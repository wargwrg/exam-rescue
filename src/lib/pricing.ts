// Clutch Up! pricing: single tools and bundles, all one-time passes.
//
// Every price and Stripe Payment Link is configurable in Vercel → Environment Variables, so prices can
// change without code changes. An offer with no Payment Link shows as "not on sale yet".
//   VITE_PRICE_SINGLE  (default: from VITE_PRICE_LABEL, else 14.99)    one tool
//   VITE_PRICE_TWO     (default 24.99)                                  any two tools
//   VITE_PRICE_ALL     (default 29.99)                                  all three tools
//   VITE_PRICE_CURRENCY (default EUR)   VITE_PASS_MONTHS (default 12)
// Payment Links (Stripe, one per offer; after payment redirect to #/hub/paid, or the tool's own /paid page):
//   VITE_CHECKOUT_URL (Exam Rescue), VITE_CW_CHECKOUT_URL, VITE_SB_CHECKOUT_URL,
//   VITE_BUNDLE_ER_CW_URL, VITE_BUNDLE_ER_SB_URL, VITE_BUNDLE_CW_SB_URL, VITE_BUNDLE_ALL_URL
// The webhook (api/stripe-webhook.ts) reads which offer was bought from the payment reference.

export type ToolId = "exam-rescue" | "coursework" | "balance";
export type OfferId = ToolId | "bundle-er-cw" | "bundle-er-sb" | "bundle-cw-sb" | "bundle-all";

export const TOOL_IDS: ToolId[] = ["exam-rescue", "coursework", "balance"];
export const TOOL_NAMES: Record<ToolId, string> = { "exam-rescue": "Exam Rescue", coursework: "Coursework Command", balance: "Student Balance" };

/** What each offer unlocks. Must match GRANTS in api/stripe-webhook.ts. */
export const OFFER_TOOLS: Record<OfferId, ToolId[]> = {
  "exam-rescue": ["exam-rescue"],
  coursework: ["coursework"],
  balance: ["balance"],
  "bundle-er-cw": ["exam-rescue", "coursework"],
  "bundle-er-sb": ["exam-rescue", "balance"],
  "bundle-cw-sb": ["coursework", "balance"],
  "bundle-all": ["exam-rescue", "coursework", "balance"],
};

export interface Offer {
  id: OfferId;
  name: string;
  tools: ToolId[];
  amount: number;
  label: string;
  url: string; // empty = not on sale yet
}

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
const parse = (v: string | undefined) => {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};
export const CURRENCY = env.VITE_PRICE_CURRENCY || "EUR";
export const PASS_MONTHS = parse(env.VITE_PASS_MONTHS) ?? 12;
export const PRICES = {
  single: parse(env.VITE_PRICE_SINGLE) ?? parse(env.VITE_PRICE_LABEL) ?? 14.99,
  two: parse(env.VITE_PRICE_TWO) ?? 24.99,
  all: parse(env.VITE_PRICE_ALL) ?? 29.99,
};

export function money(n: number) {
  try {
    return new Intl.NumberFormat("en-IE", { style: "currency", currency: CURRENCY }).format(n);
  } catch {
    return `€${n.toFixed(2)}`;
  }
}

const URLS: Record<OfferId, string> = {
  "exam-rescue": env.VITE_CHECKOUT_URL || "",
  coursework: env.VITE_CW_CHECKOUT_URL || "",
  balance: env.VITE_SB_CHECKOUT_URL || "",
  "bundle-er-cw": env.VITE_BUNDLE_ER_CW_URL || "",
  "bundle-er-sb": env.VITE_BUNDLE_ER_SB_URL || "",
  "bundle-cw-sb": env.VITE_BUNDLE_CW_SB_URL || "",
  "bundle-all": env.VITE_BUNDLE_ALL_URL || "",
};

function build(id: OfferId): Offer {
  const tools = OFFER_TOOLS[id];
  const amount = tools.length === 3 ? PRICES.all : tools.length === 2 ? PRICES.two : PRICES.single;
  const name = tools.length === 3 ? "Clutch Up! All Access" : tools.length === 2 ? `${TOOL_NAMES[tools[0]]} + ${TOOL_NAMES[tools[1]]}` : `${TOOL_NAMES[tools[0]]} pass`;
  // Exam Rescue keeps its existing label if one was set
  const label = id === "exam-rescue" && env.VITE_PRICE_LABEL ? env.VITE_PRICE_LABEL : money(amount);
  return { id, name, tools, amount, label, url: URLS[id] };
}
export const OFFERS = Object.fromEntries((Object.keys(OFFER_TOOLS) as OfferId[]).map((id) => [id, build(id)])) as Record<OfferId, Offer>;

export interface OfferOption {
  offer: Offer;
  saving: number; // vs buying the same tools one by one
  renews: ToolId[]; // tools in the offer the student already has (their pass gets 12 more months)
  recommended: boolean;
}

/**
 * Ways to unlock the tools a student doesn't have yet, best value first.
 * The recommendation is the offer that covers exactly the missing tools.
 */
export function optionsFor(owned: ToolId[]): OfferOption[] {
  const have = new Set(owned);
  const missing = TOOL_IDS.filter((t) => !have.has(t));
  if (!missing.length) return [];
  const out: OfferOption[] = [];
  for (const offer of Object.values(OFFERS)) {
    const covers = offer.tools.filter((t) => missing.includes(t));
    if (!covers.length) continue;
    const renews = offer.tools.filter((t) => have.has(t));
    const saving = Math.round((offer.tools.length * PRICES.single - offer.amount) * 100) / 100;
    const exact = covers.length === missing.length && renews.length === 0;
    out.push({ offer, saving, renews, recommended: exact });
  }
  // exact match first, then by how many missing tools it covers (desc), then price per new tool
  const perNew = (o: OfferOption) => o.offer.amount / o.offer.tools.filter((t) => missing.includes(t)).length;
  return out.sort((a, b) => Number(b.recommended) - Number(a.recommended) || b.offer.tools.filter((t) => missing.includes(t)).length - a.offer.tools.filter((t) => missing.includes(t)).length || perNew(a) - perNew(b));
}

/** The cheapest offer that includes a given tool plus every other tool the student is missing. */
export function bundleUpsell(tool: ToolId, owned: ToolId[]): OfferOption | null {
  const opts = optionsFor(owned).filter((o) => o.offer.tools.includes(tool) && o.offer.tools.length > 1 && o.renews.length === 0);
  return opts[0] ?? null;
}
