// Vercel serverless function: Stripe calls this after someone pays.
// It checks the request really came from Stripe, then unlocks that student's product for 365 days.
//
// Environment variables needed in Vercel (Settings → Environment Variables):
//   STRIPE_WEBHOOK_SECRET      – "Signing secret" (whsec_…) shown on the Stripe webhook page
//   SUPABASE_URL               – same value as VITE_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY  – Supabase → Project Settings → API keys → service_role / secret key (keep private!)
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const PASS_DAYS = 365;
const TOLERANCE_SECONDS = 300;
/** Everything that can be bought, and the tools each one unlocks. Must match OFFER_TOOLS in src/lib/pricing.ts. */
export const GRANTS = {
  "exam-rescue": ["exam-rescue"],
  coursework: ["coursework"],
  balance: ["balance"],
  "bundle-er-cw": ["exam-rescue", "coursework"],
  "bundle-er-sb": ["exam-rescue", "balance"],
  "bundle-cw-sb": ["coursework", "balance"],
  "bundle-all": ["exam-rescue", "coursework", "balance"],
} as const;
export type Product = keyof typeof GRANTS;
export const PRODUCTS = Object.keys(GRANTS) as Product[];

/** "uuid" → Exam Rescue; "uuid__coursework", "uuid__bundle-all" … → that offer. Anything else is ignored. */
export function parseReference(ref: string | null | undefined): { userId: string; product: Product } | null {
  const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:__([a-z-]+))?$/i.exec(ref ?? "");
  if (!m) return null;
  const product = (m[2] ?? "exam-rescue") as Product;
  if (!PRODUCTS.includes(product)) return null;
  return { userId: m[1].toLowerCase(), product };
}

/** Verifies Stripe's "Stripe-Signature" header (t=…,v1=…) against the raw request body. */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length) return false;
  if (Math.abs(nowSeconds - Number(t)) > TOLERANCE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  return sigs.some((s) => {
    const b = Buffer.from(s, "utf8");
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const sig = request.headers.get("stripe-signature");
  // STRIPE_WEBHOOK_SECRET_TEST is optional: set it only while testing with the Stripe sandbox, then delete it.
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_WEBHOOK_SECRET_TEST].filter((s): s is string => !!s);
  if (!secrets.some((s) => verifyStripeSignature(raw, sig, s))) {
    return new Response("Invalid signature", { status: 400 });
  }

  let event: { type?: string; data?: { object?: { client_reference_id?: string | null; payment_status?: string } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const handled = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];
  if (!event.type || !handled.includes(event.type)) return new Response("Ignored", { status: 200 });
  const session = event.data?.object ?? {};
  if (session.payment_status !== "paid") return new Response("Not paid yet", { status: 200 });
  const ref = parseReference(session.client_reference_id);
  if (!ref) return new Response("No user id on payment", { status: 200 });

  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const now = Date.now();
  const extend = (current: string | null | undefined) => {
    const from = current && Date.parse(current) > now ? Date.parse(current) : now;
    return new Date(from + PASS_DAYS * 86400000).toISOString();
  };

  for (const tool of GRANTS[ref.product]) {
    if (tool === "exam-rescue") {
      // Exam Rescue keeps its access on the accounts row.
      const { data: row, error: readErr } = await supabase.from("accounts").select("paid_until").eq("user_id", ref.userId).maybeSingle();
      if (readErr) return new Response(readErr.message, { status: 500 });
      const paidUntil = extend(row?.paid_until);
      const { error } = row
        ? await supabase.from("accounts").update({ paid_until: paidUntil }).eq("user_id", ref.userId)
        : await supabase.from("accounts").insert({ user_id: ref.userId, paid_until: paidUntil });
      if (error) return new Response(error.message, { status: 500 });
    } else {
      // Newer tools keep their access in product_access, one row per student per tool.
      const { data: row, error: readErr } = await supabase.from("product_access").select("paid_until").eq("user_id", ref.userId).eq("product", tool).maybeSingle();
      if (readErr) return new Response(readErr.message, { status: 500 });
      const { error } = await supabase.from("product_access").upsert({ user_id: ref.userId, product: tool, paid_until: extend(row?.paid_until) }, { onConflict: "user_id,product" });
      if (error) return new Response(error.message, { status: 500 });
    }
  }

  return new Response("OK", { status: 200 });
}
