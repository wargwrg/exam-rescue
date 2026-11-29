// One-click unsubscribe from trial reminder emails (sign-in emails are unaffected).
// Link format: /api/unsubscribe?u=<user id>&t=<token>, token = HMAC of the user id (see trial-emails.ts).
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function tokenFor(userId: string, secret: string) {
  return createHmac("sha256", secret).update(`unsubscribe:${userId}`).digest("hex").slice(0, 32);
}

function page(title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0B1630;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;color:#fff;padding:24px;">
<div style="max-width:420px;text-align:center;">
<img src="/brand/clutchup-white.png" alt="Clutch Up!" width="160" style="margin-bottom:28px;">
<h1 style="font-size:24px;font-weight:600;margin:0 0 10px;">${title}</h1>
<p style="color:#CBD5E1;line-height:1.55;margin:0 0 24px;">${body}</p>
<a href="/" style="color:#93C5FD;">Back to Clutch Up!</a></div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const u = url.searchParams.get("u") ?? "";
  const t = url.searchParams.get("t") ?? "";
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !process.env.SUPABASE_URL) return page("Something went wrong", "Please email support@clutchup.org and we'll unsubscribe you.", 500);
  const expected = tokenFor(u, secret);
  const ok = /^[0-9a-f-]{36}$/i.test(u) && t.length === expected.length && timingSafeEqual(Buffer.from(t), Buffer.from(expected));
  if (!ok) return page("Link not valid", "This unsubscribe link doesn't look right. Email support@clutchup.org and we'll sort it out.", 400);
  const db = createClient(process.env.SUPABASE_URL, secret, { auth: { persistSession: false } });
  const { error } = await db.from("accounts").update({ email_opt_out: true }).eq("user_id", u);
  if (error) return page("Something went wrong", "Please try again, or email support@clutchup.org.", 500);
  return page("You're unsubscribed", "You won't get any more trial reminder emails. Sign-in emails still arrive when you ask for them.");
}

export const GET = handle;
export const POST = handle; // mail apps' one-click unsubscribe
