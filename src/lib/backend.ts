// Storage + login.
// If VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set, accounts and data live in
// Supabase. Otherwise the app runs in DEMO MODE and keeps everything in this browser.
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { AppData } from "./types";

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const CHECKOUT_URL = (import.meta.env.VITE_CHECKOUT_URL as string | undefined) || "";
export const PRICE_LABEL = (import.meta.env.VITE_PRICE_LABEL as string | undefined) || "€14.99";
export const TRIAL_DAYS = 3;
// Coursework Command: its own Stripe Payment Link (client_reference_id gets "__coursework" added).
export const CW_CHECKOUT_URL = (import.meta.env.VITE_CW_CHECKOUT_URL as string | undefined) || "";
export const CW_PRICE_LABEL = (import.meta.env.VITE_CW_PRICE_LABEL as string | undefined) || PRICE_LABEL;

/** Products sold under Clutch Up!. Exam Rescue's access lives on the accounts row; newer products in product_access. */
export type ProductId = "exam-rescue" | "coursework";
export interface ProductRecord {
  trialStartedAt: string | null;
  paidUntil: string | null;
}

export const supabase: SupabaseClient | null = URL && KEY ? createClient(URL, KEY) : null;
export const DEMO_MODE = !supabase;

export interface Account {
  userId: string;
  email: string | null;
  trialStartedAt: string; // ISO timestamp
  paidUntil: string | null; // ISO timestamp
  data: AppData | null;
  /** Coursework Command data as saved (normalised by the store), null if never used. */
  cw: unknown | null;
  /** Access records for products other than Exam Rescue. */
  products: Partial<Record<Exclude<ProductId, "exam-rescue">, ProductRecord>>;
}

const LS_ACCOUNT = "clutchup.account.v1";
const LS_CW = "clutchup.coursework.v1";
const LS_PRODUCTS = "clutchup.products.v1";
const LS_NEXT = "clutchup.next";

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
  return { ...a, cw: lsGet(LS_CW), products: lsGet(LS_PRODUCTS) ?? {} };
}
function saveLocal(a: Account | null) {
  if (!a) {
    lsSet(LS_ACCOUNT, null);
    lsSet(LS_CW, null);
    lsSet(LS_PRODUCTS, null);
    return;
  }
  // coursework data and product access are stored under their own keys
  const { cw: _cw, products: _p, ...rest } = a;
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
  const [acc, cwRow, access] = await Promise.all([
    sb.from("accounts").select("*").eq("user_id", user.id).maybeSingle(),
    sb.from("coursework").select("data").eq("user_id", user.id).maybeSingle(),
    sb.from("product_access").select("product, trial_started_at, paid_until").eq("user_id", user.id),
  ]);
  if (acc.error) throw acc.error;
  if (cwRow.error) throw cwRow.error;
  if (access.error) throw access.error;
  const products: Account["products"] = {};
  for (const r of access.data ?? []) {
    if (r.product === "coursework") products.coursework = { trialStartedAt: r.trial_started_at, paidUntil: r.paid_until };
  }
  const cw = cwRow.data?.data ?? null;
  cwRowExists = !!cwRow.data;
  let row = acc.data;
  if (!row) {
    const { data: created, error: e2 } = await sb.from("accounts").insert({ user_id: user.id, data: null }).select("*").single();
    if (e2) throw e2;
    row = created;
  }
  return { userId: user.id, email: user.email ?? null, trialStartedAt: row.trial_started_at, paidUntil: row.paid_until, data: row.data, cw, products };
}

/** Demo mode only: start a local trial without an account. */
export function startLocalTrial(): Account {
  const a: Account = { userId: "local", email: null, trialStartedAt: new Date().toISOString(), paidUntil: null, data: null, cw: null, products: {} };
  saveLocal(a);
  return a;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pending: { a: Account; d: AppData } | null = null;
export function saveData(account: Account, data: AppData) {
  if (!supabase) {
    saveLocal({ ...account, data });
    return;
  }
  // debounce cloud saves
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

// ------------------------------------------------------------------ Coursework Command storage
let cwRowExists = false;
let cwTimer: ReturnType<typeof setTimeout> | null = null;
let cwPending: { a: Account; d: unknown } | null = null;
export function saveCw(account: Account, data: unknown) {
  if (!supabase) {
    lsSet(LS_CW, data);
    return;
  }
  cwPending = { a: account, d: data };
  if (cwTimer) clearTimeout(cwTimer);
  cwTimer = setTimeout(flushCw, 500);
}
export async function flushCw() {
  if (!supabase || !cwPending) return;
  const { a, d } = cwPending;
  cwPending = null;
  const now = new Date().toISOString();
  if (cwRowExists) {
    const { data: upd, error } = await supabase.from("coursework").update({ data: d, updated_at: now }).eq("user_id", a.userId).select("user_id");
    if (!error && upd && upd.length) return;
  }
  const { error } = await supabase.from("coursework").insert({ user_id: a.userId, data: d, updated_at: now });
  if (!error) cwRowExists = true;
  else if (error.code === "23505") {
    cwRowExists = true;
    await supabase.from("coursework").update({ data: d, updated_at: now }).eq("user_id", a.userId);
  }
}

/** Saves anything still waiting (called when the tab is hidden or closed). */
export function flushAll() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (cwTimer) {
    clearTimeout(cwTimer);
    cwTimer = null;
  }
  return Promise.all([flushSave(), flushCw()]);
}

/** Starts a product's free trial the first time a student opens it (never resets an existing one). */
export async function startProductTrial(a: Account, product: Exclude<ProductId, "exam-rescue">): Promise<Account> {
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
  const until = new Date(Date.now() + 365 * 86400000).toISOString();
  const next = { ...a, paidUntil: until, data };
  saveLocal(next);
  return next;
}

/** Demo mode only: pretend Coursework Command was bought. */
export function demoUnlockProduct(a: Account, product: Exclude<ProductId, "exam-rescue">): Account {
  const until = new Date(Date.now() + 365 * 86400000).toISOString();
  const products = { ...a.products, [product]: { trialStartedAt: a.products[product]?.trialStartedAt ?? new Date().toISOString(), paidUntil: until } };
  lsSet(LS_PRODUCTS, products);
  return { ...a, products };
}

/** Stripe Payment Link with the student's account id attached, so the webhook knows who paid. */
export function checkoutLink(a: Account): string | null {
  if (!CHECKOUT_URL) return null;
  const u = new window.URL(CHECKOUT_URL);
  u.searchParams.set("client_reference_id", a.userId);
  if (a.email) u.searchParams.set("prefilled_email", a.email);
  return u.toString();
}

/** Payment Link for any product; the webhook reads the product from the reference suffix. */
export function productCheckoutLink(a: Account, product: ProductId): string | null {
  if (product === "exam-rescue") return checkoutLink(a);
  if (!CW_CHECKOUT_URL) return null;
  const u = new window.URL(CW_CHECKOUT_URL);
  u.searchParams.set("client_reference_id", `${a.userId}__${product}`);
  if (a.email) u.searchParams.set("prefilled_email", a.email);
  return u.toString();
}

export function onAuthChange(cb: () => void) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange(() => cb());
  return () => data.subscription.unsubscribe();
}

// ------------------------------------------------------------------ access rules
export type Access = { kind: "paid"; until: string } | { kind: "trial"; daysLeft: number; hoursLeft: number } | { kind: "expired" };
/** Access to a newer product: "none" means the student hasn't opened it yet (no trial started). */
export type ProductAccess = Access | { kind: "none" };

export function productAccess(rec: ProductRecord | undefined): ProductAccess {
  if (!rec || (!rec.trialStartedAt && !rec.paidUntil)) return { kind: "none" };
  return accessOf({ trialStartedAt: rec.trialStartedAt ?? new Date(0).toISOString(), paidUntil: rec.paidUntil });
}

export function accessOf(a: Pick<Account, "trialStartedAt" | "paidUntil">): Access {
  const now = Date.now();
  if (a.paidUntil && Date.parse(a.paidUntil) > now) return { kind: "paid", until: a.paidUntil };
  const end = Date.parse(a.trialStartedAt) + TRIAL_DAYS * 86400000;
  if (end > now) {
    const ms = end - now;
    return { kind: "trial", daysLeft: Math.ceil(ms / 86400000), hoursLeft: Math.ceil(ms / 3600000) };
  }
  return { kind: "expired" };
}
