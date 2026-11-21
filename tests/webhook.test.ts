import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifyStripeSignature, POST } from "../api/stripe-webhook";

const secret = "whsec_test";
const sign = (body: string, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
const body = JSON.stringify({ type: "checkout.session.completed", data: { object: { client_reference_id: "not-a-uuid", payment_status: "paid" } } });

describe("Stripe webhook", () => {
  it("accepts a correct signature", () => expect(verifyStripeSignature(body, sign(body), secret)).toBe(true));
  it("rejects a tampered body", () => expect(verifyStripeSignature(body + " ", sign(body), secret)).toBe(false));
  it("rejects an old (replayed) signature", () => expect(verifyStripeSignature(body, sign(body, 1_000_000), secret)).toBe(false));
  it("rejects a missing signature", () => expect(verifyStripeSignature(body, null, secret)).toBe(false));

  it("returns 400 for forged requests", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const res = await POST(new Request("http://x/api", { method: "POST", body, headers: { "stripe-signature": "t=1,v1=bad" } }));
    expect(res.status).toBe(400);
  });
  it("ignores payments without a valid user id", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const res = await POST(new Request("http://x/api", { method: "POST", body, headers: { "stripe-signature": sign(body) } }));
    expect(await res.text()).toBe("No user id on payment");
  });
  it("ignores other event types", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const b = JSON.stringify({ type: "customer.created" });
    const res = await POST(new Request("http://x/api", { method: "POST", body: b, headers: { "stripe-signature": sign(b) } }));
    expect(await res.text()).toBe("Ignored");
  });
});

import { parseReference } from "../api/stripe-webhook";
describe("payment reference", () => {
  const u = "44eaa79c-bb1c-4db2-8729-e3f92ead172c";
  it("plain id is Exam Rescue (existing links keep working)", () => {
    expect(parseReference(u)).toEqual({ userId: u, product: "exam-rescue" });
  });
  it("suffix picks the product", () => {
    expect(parseReference(`${u}__coursework`)).toEqual({ userId: u, product: "coursework" });
  });
  it("rejects unknown products and junk", () => {
    expect(parseReference(`${u}__balance`)).toEqual({ userId: u, product: "balance" });
    expect(parseReference(`${u}__bundle-all`)).toEqual({ userId: u, product: "bundle-all" });
    expect(parseReference(`${u}__bundle-everything`)).toBeNull();
    expect(parseReference("not-a-user")).toBeNull();
    expect(parseReference(null)).toBeNull();
    expect(parseReference(`${u}x`)).toBeNull();
  });
});

import { GRANTS } from "../api/stripe-webhook";
import { OFFER_TOOLS, optionsFor, bundleUpsell, PRICES } from "../src/lib/pricing";
describe("pricing and bundles", () => {
  it("webhook grants match what the app sells", () => {
    expect(Object.fromEntries(Object.entries(GRANTS).map(([k, v]) => [k, [...v]]))).toEqual(OFFER_TOOLS);
  });
  it("new student: All Access is recommended, with the saving shown", () => {
    const o = optionsFor([]);
    expect(o[0].offer.id).toBe("bundle-all");
    expect(o[0].recommended).toBe(true);
    expect(o[0].saving).toBeCloseTo(3 * PRICES.single - PRICES.all, 2);
  });
  it("owns Exam Rescue: the two-tool bundle for the other two is recommended", () => {
    const o = optionsFor(["exam-rescue"]);
    expect(o[0].offer.id).toBe("bundle-cw-sb");
    expect(o.find((x) => x.offer.id === "bundle-all")?.renews).toEqual(["exam-rescue"]);
    expect(bundleUpsell("coursework", ["exam-rescue"])?.offer.id).toBe("bundle-cw-sb");
  });
  it("owns two tools: the single remaining tool is recommended; owns all: nothing to buy", () => {
    expect(optionsFor(["exam-rescue", "coursework"])[0].offer.id).toBe("balance");
    expect(optionsFor(["exam-rescue", "coursework", "balance"])).toEqual([]);
  });
});
