// Storage + login for every Clutch Up! tool.
// If VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set, accounts and data live in
// Supabase. Otherwise the app runs in DEMO MODE and keeps everything in this browser.
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { AppData } from "./types";
import { OFFERS, type OfferId, type ToolId } from "./pricing";

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const TRIAL_DAYS = 3;
/** Show "Continue with Google"? Only once Google sign-in is switched on in Supabase (Authentication → Providers → Google). */
export const GOOGLE_SIGNIN = false;
// Kept for older screens; prices and links now live in pricing.ts.
export const CHECKOUT_URL = OFFERS["exam-rescue"].url;
export const PRICE_LABEL = OFFERS["exam-rescue"].label;
export const CW_PRICE_LABEL = OFFERS.coursework.label;

/** Products sold under Clutch Up!. Exam Rescue's access lives on the accounts row; newer products in product_access. */
export type ProductId = ToolId;
export type NewProduct = Exclude<ProductId, "exam-rescue">;
export interface ProductRecord {
  trialStartedAt: string | null;
  paidUntil: string | null;
}

export const supabase: SupabaseClient | null = URL && KEY ? createClient(URL, KEY) : null;
export const DEMO_MODE = !supabase;

export interface Account {
  userId: string;
  email: string | null;
  trialStartedAt: string; // Exam Rescue trial start (ISO timestamp)
  paidUntil: string | null; // Exam Rescue paid until (ISO timestamp)
  data: AppData | null; // Exam Rescue plan
  /** Coursework Command data as saved (normalised by the store), null if never used. */
  cw: unknown | null;
  /** Student Balance data as saved (normalised by the store), null if never used. */
  sb: unknown | null;
  /** Access records for products other than Exam Rescue. */
  products: Partial<Record<NewProduct, ProductRecord>>;
  /** Extra free days (from referrals) added to every tool's trial. */
  bonusDays?: number;
}

const LS_ACCOUNT = "clutchup.account.v1";
const LS_CW = "clutchup.coursework.v1";
const LS_SB = "clutchup.balance.v1";
const LS_PRODUCTS = "clutchup.products.v1";
const LS_NEXT = "clutchup.next";
const LS_BUY = "clutchup.buy";

function lsGet<T>(k: string): T | null {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function lsSet(k: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
}

// ------------------------------------------------------------------ demo (browser) storage
function loadLocal(): Account | null {
  const a = lsGet<Account>(LS_ACCOUNT);
  if (!a) return null;
  return { ...a, cw: lsGet(LS_CW), sb: lsGet(LS_SB), products: lsGet(LS_PRODUCTS) ?? {} };
}
function saveLocal(a: Account | null) {
  if (!a) {
    for (const k of [LS_ACCOUNT, LS_CW, LS_SB, LS_PRODUCTS]) lsSet(k, null);
    return;
  }
  // each tool's data and the product access are stored under their own keys
  const { cw: _cw, sb: _sb, products: _p, ...rest } = a;
  lsSet(LS_ACCOUNT, rest);
}

// ------------------------------------------------------------------ public API
export async function getAccount(): Promise<Account | null> {
  if (!supabase) return loadLocal();
  const { data: s } = await supabase.auth.getSession();
  const user = s.session?.user;
  if (!user) return null;
  return fetchOrCreateRow(user);
}

async function fetchOrCreateRow(user: User): Promise<Account> {
  const sb = supabase!;
  const [acc, cwRow, sbRow, access] = await Promise.all([
    sb.from("accounts").select("*").eq("user_id", user.id).maybeSingle(),
    sb.from("coursework").select("data").eq("user_id", user.id).maybeSingle(),
    sb.from("balance").select("data").eq("user_id", user.id).maybeSingle(),
    sb.from("product_access").select("product, trial_started_at, paid_until").eq("user_id", user.id),
  ]);
  for (const r of [acc, cwRow, sbRow, access]) if (r.error) throw r.error;
  const products: Account["products"] = {};
  for (const r of access.data ?? []) {
    if (r.product === "coursework" || r.product === "balance") products[r.product as NewProduct] = { trialStartedAt: r.trial_started_at, paidUntil: r.paid_until };
  }
  cwDoc.setExists(!!cwRow.data);
  sbDoc.setExists(!!sbRow.data);
  let row = acc.data;
  if (!row) {
    const { data: created, error: e2 } = await sb.from("accounts").insert({ user_id: user.id, data: null }).select("*").single();
    if (e2) throw e2;
    row = created;
  }
  // Arrived through a friend's link? Claim the referral once (the server checks it's a new account).
  const ref = takeRef();
  if (ref) {
    const { data: res } = await sb.rpc("claim_referral", { p_code: ref });
    if (res === "ok") {
      lsSet(LS_REF_RESULT, { at: Date.now() });
      const { data: again } = await sb.from("accounts").select("*").eq("user_id", user.id).maybeSingle();
      if (again) row = again;
    }
  }
  return {
    userId: user.id,
    email: user.email ?? null,
    trialStartedAt: row.trial_started_at,
    paidUntil: row.paid_until,
    data: row.data,
    cw: cwRow.data?.data ?? null,
    sb: sbRow.data?.data ?? null,
    products,
    bonusDays: Number(row.bonus_days) || 0,
  };
}

// ------------------------------------------------------------------ referrals
const LS_REF = "clutchup.ref";
const LS_REF_RESULT = "clutchup.refResult";
const REF_RE = /^[A-HJ-NP-Z2-9]{6}$/;

/** Reads ?ref=CODE (or #/r/CODE) from the address once and keeps it until the student signs in. */
export function captureRef() {
  try {
    const q = new URLSearchParams(window.location.search).get("ref");
    const h = window.location.hash.match(/^#\/r\/([A-Za-z0-9]{6})/)?.[1];
    const code = (q || h || "").toUpperCase();
    if (REF_RE.test(code)) {
      lsSet(LS_REF, { code, at: Date.now() });
      if (q) {
        const u = new globalThis.URL(window.location.href);
        u.searchParams.delete("ref");
        window.history.replaceState(null, "", u.toString());
      }
      if (h) window.location.hash = "#/";
    }
  } catch {
    /* ignore */
  }
}
/** A friend's code waiting to be claimed (kept for 14 days). */
export function pendingRef(): string | null {
  const r = lsGet<{ code: string; at: number }>(LS_REF);
  return r && Date.now() - r.at < 14 * 86400000 ? r.code : null;
}
function takeRef(): string | null {
  const c = pendingRef();
  lsSet(LS_REF, null);
  return c;
}
/** True once, right after a referral gave this student bonus days. */
export function takeReferralWelcome(): boolean {
  const r = lsGet<{ at: number }>(LS_REF_RESULT);
  if (!r) return false;
  lsSet(LS_REF_RESULT, null);
  return Date.now() - r.at < 86400000;
}
export interface MyReferral {
  code: string;
  link: string;
  rewarded: number;
  max: number;
  days: number;
}
export async function myReferral(): Promise<MyReferral | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("my_referral");
  if (error || !data) return null;
  const r = (Array.isArray(data) ? data[0] : data) as { code: string; rewarded: number; max_rewards: number; days: number };
  if (!r?.code) return null;
  return { code: r.code, link: `https://www.clutchup.org/?ref=${r.code}`, rewarded: r.rewarded, max: r.max_rewards, days: r.days };
}

/** Owner-only numbers (the server refuses everyone else). */
export async function ownerStats(): Promise<Record<string, unknown> | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("owner_stats");
  return error ? null : (data as Record<string, unknown>);
}
export const OWNER_EMAIL = "julianjborg10@gmail.com";

/** Demo mode only: start a local trial without an account. */
export function startLocalTrial(): Account {
  const a: Account = { userId: "local", email: null, trialStartedAt: new Date().toISOString(), paidUntil: null, data: null, cw: null, sb: null, products: {} };
  saveLocal(a);
  return a;
}

// ------------------------------------------------------------------ Exam Rescue plan storage
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pending: { a: Account; d: AppData } | null = null;
export function saveData(account: Account, data: AppData) {
  if (!supabase) {
    saveLocal({ ...account, data });
    return;
  }
  pending = { a: account, d: data };
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 800);
}
export async function flushSave() {
  if (!supabase || !pending) return;
  const { a, d } = pending;
  pending = null;
  await supabase.from("accounts").update({ data: d, updated_at: new Date().toISOString() }).eq("user_id", a.userId);
}

// ------------------------------------------------------------------ one JSON document per student per tool
function makeDoc(table: "coursework" | "balance", lsKey: string) {
  let exists = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let waiting: { a: Account; d: unknown } | null = null;
  async function flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!supabase || !waiting) return;
    const { a, d } = waiting;
    waiting = null;
    const now = new Date().toISOString();
    if (exists) {
      const { data: upd, error } = await supabase.from(table).update({ data: d, updated_at: now }).eq("user_id", a.userId).select("user_id");
      if (!error && upd && upd.length) return;
    }
    const { error } = await supabase.from(table).insert({ user_id: a.userId, data: d, updated_at: now });
    if (!error) exists = true;
    else if (error.code === "23505") {
      exists = true;
      await supabase.from(table).update({ data: d, updated_at: now }).eq("user_id", a.userId);
    }
  }
  return {
    setExists(v: boolean) {
      exists = v;
    },
    save(account: Account, data: unknown) {
      if (!supabase) {
        lsSet(lsKey, data);
        return;
      }
      waiting = { a: account, d: data };
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, 500);
    },
    flush,
  };
}
const cwDoc = makeDoc("coursework", LS_CW);
const sbDoc = makeDoc("balance", LS_SB);
export const saveCw = (a: Account, d: unknown) => cwDoc.save(a, d);
export const saveSb = (a: Account, d: unknown) => sbDoc.save(a, d);

/** Saves anything still waiting (called when the tab is hidden or closed). */
export function flushAll() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  return Promise.all([flushSave(), cwDoc.flush(), sbDoc.flush()]);
}

/** Starts a product's free trial the first time a student opens it (never resets an existing one). */
export async function startProductTrial(a: Account, product: NewProduct): Promise<Account> {
  if (!supabase) {
    const products = { ...a.products, [product]: a.products[product] ?? { trialStartedAt: new Date().toISOString(), paidUntil: null } };
    lsSet(LS_PRODUCTS, products);
    return { ...a, products };
  }
  const { data, error } = await supabase.rpc("start_product_trial", { p_product: product });
  if (error) throw error;
  const r = data as { trial_started_at: string | null; paid_until: string | null };
  return { ...a, products: { ...a.products, [product]: { trialStartedAt: r.trial_started_at, paidUntil: r.paid_until } } };
}

/** Where to send the student after they sign in (e.g. straight into Coursework Command). */
export function setNextRoute(route: string | null) {
  lsSet(LS_NEXT, route);
}
/** True if this browser looks signed in, so loading can show the app's outline instead of the sign-up page's. */
export function hasStoredSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? "";
      if ((k.startsWith("sb-") && k.endsWith("-auth-token")) || k === "clutchup.account.v1") return true;
    }
  } catch {
    /* storage blocked */
  }
  return false;
}

/** A pass picked before signing in: checkout opens as soon as the student is signed in. */
export function setPendingOffer(offer: OfferId | null) {
  lsSet(LS_BUY, offer);
}
export function takePendingOffer(): OfferId | null {
  const o = lsGet<OfferId>(LS_BUY);
  lsSet(LS_BUY, null);
  return o && o in OFFERS ? o : null;
}

export function takeNextRoute(): string | null {
  const r = lsGet<string>(LS_NEXT);
  lsSet(LS_NEXT, null);
  return r;
}

export async function sendMagicLink(email: string) {
  if (!supabase) throw new Error("Sign-in isn't set up yet (demo mode).");
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
  if (error) throw error;
}

export async function signInWithGoogle() {
  if (!supabase) throw new Error("Sign-in isn't set up yet (demo mode).");
  const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
  if (error) throw error;
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
  else saveLocal(null);
}

export async function redeemCode(code: string): Promise<string> {
  if (!supabase) throw new Error("Codes work once the app is connected to Supabase.");
  const { data, error } = await supabase.rpc("redeem_code", { p_code: code.trim().toUpperCase() });
  if (error) throw error;
  return data as string; // new paid_until
}

/** Demo mode only: pretend a purchase happened so the full app can be tested. */
export function demoUnlock(a: Account, data: AppData): Account {
  return demoGrant({ ...a, data }, ["exam-rescue"]);
}
export function demoUnlockProduct(a: Account, product: NewProduct): Account {
  return demoGrant(a, [product]);
}
/** Demo mode only: grant one or more tools for a year (used for bundles too). */
export function demoGrant(a: Account, tools: ToolId[]): Account {
  const until = new Date(Date.now() + 365 * 86400000).toISOString();
  let next: Account = { ...a, products: { ...a.products } };
  for (const t of tools) {
    if (t === "exam-rescue") next = { ...next, paidUntil: until };
    else next.products[t] = { trialStartedAt: next.products[t]?.trialStartedAt ?? new Date().toISOString(), paidUntil: until };
  }
  saveLocal(next);
  lsSet(LS_PRODUCTS, next.products);
  return next;
}

/** Stripe Payment Link for any single tool or bundle, with the student's id attached for the webhook. */
export function offerLink(a: Account, offer: OfferId): string | null {
  const o = OFFERS[offer];
  if (!o?.url) return null;
  const u = new window.URL(o.url);
  // Exam Rescue's original link sends just the id; every other offer adds "__<offer>".
  u.searchParams.set("client_reference_id", offer === "exam-rescue" ? a.userId : `${a.userId}__${offer}`);
  if (a.email) u.searchParams.set("prefilled_email", a.email);
  return u.toString();
}
export const checkoutLink = (a: Account) => offerLink(a, "exam-rescue");
export const productCheckoutLink = (a: Account, product: ProductId) => offerLink(a, product);

export function onAuthChange(cb: () => void) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange(() => cb());
  return () => data.subscription.unsubscribe();
}

// ------------------------------------------------------------------ access rules
export type Access = { kind: "paid"; until: string } | { kind: "trial"; daysLeft: number; hoursLeft: number } | { kind: "expired" };
/** Access to a newer product: "none" means the student hasn't opened it yet (no trial started). */
export type ProductAccess = Access | { kind: "none" };

export function productAccess(rec: ProductRecord | undefined, bonusDays = 0): ProductAccess {
  if (!rec || (!rec.trialStartedAt && !rec.paidUntil)) return { kind: "none" };
  return accessOf({ trialStartedAt: rec.trialStartedAt ?? new Date(0).toISOString(), paidUntil: rec.paidUntil, bonusDays: rec.trialStartedAt ? bonusDays : 0 });
}

export function accessOf(a: Pick<Account, "trialStartedAt" | "paidUntil" | "bonusDays">): Access {
  const now = Date.now();
  if (a.paidUntil && Date.parse(a.paidUntil) > now) return { kind: "paid", until: a.paidUntil };
  const end = Date.parse(a.trialStartedAt) + (TRIAL_DAYS + (a.bonusDays ?? 0)) * 86400000;
  if (end > now) {
    const ms = end - now;
    return { kind: "trial", daysLeft: Math.ceil(ms / 86400000), hoursLeft: Math.ceil(ms / 3600000) };
  }
  return { kind: "expired" };
}
