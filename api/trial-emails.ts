// Daily job (Vercel cron, see vercel.json): emails students whose free trial ends within a day,
// and students whose trial has just ended, for each tool they actually use.
// - Never sends the same email twice (email_log), skips anyone who paid or unsubscribed.
// - Safe to call more than once a day: it only sends what is due and not yet sent.
// Needs env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY. Optional: PROMO_CODE, PROMO_TEXT.
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const TRIAL_DAYS = 3;
const DAY = 86400000;
const SITE = "https://www.clutchup.org";
const FROM = "Clutch Up! <support@clutchup.org>";

export type Tool = "exam-rescue" | "coursework" | "balance";
export const TOOL_NAME: Record<Tool, string> = { "exam-rescue": "Exam Rescue", coursework: "Coursework Command", balance: "Student Balance" };
const TOOL_UNLOCK: Record<Tool, string> = { "exam-rescue": "#/unlock", coursework: "#/cc/unlock", balance: "#/sb/unlock" };
const TOOL_WHAT: Record<Tool, string> = {
  "exam-rescue": "your revision plan",
  coursework: "your coursework plan",
  balance: "your shifts, budget and savings",
};

export interface TrialRow {
  userId: string;
  tool: Tool;
  trialStartedAt: string | null;
  paidUntil: string | null;
  bonusDays: number;
}
export type Kind = "trial_ending" | "trial_ended";

/** Which emails are due right now, grouped per student. `sent` holds "userId|kind|tool" keys already sent. */
export function dueEmails(rows: TrialRow[], now: number, sent: Set<string>): Map<string, { kind: Kind; tools: Tool[] }[]> {
  const out = new Map<string, { kind: Kind; tools: Tool[] }[]>();
  const add = (u: string, kind: Kind, tool: Tool) => {
    const list = out.get(u) ?? [];
    let g = list.find((x) => x.kind === kind);
    if (!g) list.push((g = { kind, tools: [] }));
    g.tools.push(tool);
    out.set(u, list);
  };
  for (const r of rows) {
    if (!r.trialStartedAt) continue;
    if (r.paidUntil && Date.parse(r.paidUntil) > now) continue;
    const end = Date.parse(r.trialStartedAt) + (TRIAL_DAYS + (r.bonusDays || 0)) * DAY;
    const left = end - now;
    // ends within the next ~day (the job runs daily, so allow a little slack)
    if (left > 0 && left <= 26 * 3600000 && !sent.has(`${r.userId}|trial_ending|${r.tool}`)) add(r.userId, "trial_ending", r.tool);
    // ended in the last 3 days
    else if (left <= 0 && left > -3 * DAY && !sent.has(`${r.userId}|trial_ended|${r.tool}`)) add(r.userId, "trial_ended", r.tool);
  }
  return out;
}

const listNames = (tools: Tool[]) => {
  const n = tools.map((t) => TOOL_NAME[t]);
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
};

export function unsubscribeToken(userId: string, secret: string) {
  return createHmac("sha256", secret).update(`unsubscribe:${userId}`).digest("hex").slice(0, 32);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(o: { preheader: string; title: string; intro: string; button: string; href: string; after?: string; note: string; unsubscribe: string }) {
  const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:#EEF2F8;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#EEF2F8;">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#EEF2F8;">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;">
    <tr><td style="background:#0B1630;background-image:linear-gradient(135deg,#1E3A8A 0%,#0B1630 70%);border-radius:20px 20px 0 0;padding:28px 32px;">
      <img src="${SITE}/brand/clutchup-white.png" width="170" height="23" alt="Clutch Up!" style="display:block;border:0;width:170px;height:auto;">
    </td></tr>
    <tr><td style="background:#FFFFFF;border-radius:0 0 20px 20px;padding:36px 32px 32px;font-family:${FONT};color:#0F172A;box-shadow:0 12px 32px -12px rgba(15,23,42,.18);">
      <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.01em;color:#0B1630;">${esc(o.title)}</h1>
      <p style="margin:0 0 28px;font-size:16px;line-height:1.55;color:#334155;">${o.intro}</p>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
        <td style="border-radius:999px;background:#2563EB;background-image:linear-gradient(180deg,#3B82F6,#1D4ED8);">
          <a href="${o.href}" style="display:inline-block;padding:15px 30px;font-size:16px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">${esc(o.button)}</a>
        </td></tr></table>
      ${o.after ? `<p style="margin:28px 0 0;font-size:14px;line-height:1.55;color:#475569;">${o.after}</p>` : ""}
      <hr style="border:0;border-top:1px solid #E2E8F0;margin:28px 0 20px;">
      <p style="margin:0;font-size:13px;line-height:1.55;color:#64748B;">${o.note}</p>
    </td></tr>
    <tr><td align="center" style="padding:22px 16px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:#64748B;">
      Clutch Up! · Revision, coursework and money, sorted.<br>
      Questions? <a href="mailto:support@clutchup.org" style="color:#475569;">support@clutchup.org</a> · <a href="${SITE}" style="color:#475569;">clutchup.org</a><br>
      <a href="${o.unsubscribe}" style="color:#94A3B8;">Unsubscribe from reminder emails</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>
`;
}

/** Subject + HTML for one email. Exported so it can be previewed and tested. */
/** The discount (promo) only goes in the "trial ended" email, as a reason to come back. */
export function buildEmail(kind: Kind, tools: Tool[], unsubscribe: string, promo?: { code: string; text: string }) {
  const names = listNames(tools);
  const one = tools.length === 1;
  const href = `${SITE}/${one ? TOOL_UNLOCK[tools[0]] : "#/hub"}`;
  const what = one ? TOOL_WHAT[tools[0]] : "your plans";
  const promoLine = promo ? `<b>${esc(promo.text)}</b> Use code <b style="letter-spacing:.05em;">${esc(promo.code)}</b> at checkout.` : "";
  if (kind === "trial_ending") {
    return {
      subject: `Your ${names} trial ends tomorrow`,
      html: layout({
        preheader: `Keep ${what} going. One payment, no subscription.`,
        title: "Your free trial ends tomorrow",
        intro: `Your free trial of <b>${esc(names)}</b> ends in less than a day. Get a pass now and ${esc(what)} keeps going without a gap.`,
        button: one ? `Keep ${TOOL_NAME[tools[0]]}` : "See my passes",
        href,
        after: "One payment for 12 months. No subscription, nothing renews, and there's a 14-day money-back guarantee. Everything you've set up stays exactly as it is.",
        note: "You're getting this because you started a free trial on clutchup.org.",
        unsubscribe,
      }),
    };
  }
  return {
    subject: `Your ${names} trial has ended`,
    html: layout({
      preheader: "Everything you set up is saved. Pick up where you left off.",
      title: "Your free trial has ended",
      intro: `Your free trial of <b>${esc(names)}</b> is over, but nothing is lost: ${esc(what)} is saved in your account. Get a pass and carry on right where you left off.`,
      button: "Unlock it again",
      href,
      after: `12 months for a single payment. No subscription, and a 14-day money-back guarantee.${promoLine ? `<br><br>${promoLine}` : ""}`,
      note: "You're getting this because you started a free trial on clutchup.org. This is the last reminder about this trial.",
      unsubscribe,
    }),
  };
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const dry = url.searchParams.get("dry") === "1"; // ?dry=1 lists what would be sent, sends nothing
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, PROMO_CODE, PROMO_TEXT } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return new Response("Missing Supabase settings", { status: 500 });
  if (!dry && !RESEND_API_KEY) return new Response("Missing RESEND_API_KEY", { status: 500 });
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const now = Date.now();
  const since = new Date(now - (TRIAL_DAYS + 40) * DAY).toISOString(); // older trials can't be due (max bonus is 35 days)

  const [acc, prod, log] = await Promise.all([
    db.from("accounts").select("user_id, trial_started_at, paid_until, bonus_days, email_opt_out, data->setupDone").gte("trial_started_at", since),
    db.from("product_access").select("user_id, product, trial_started_at, paid_until").gte("trial_started_at", since),
    db.from("email_log").select("user_id, kind, tool"),
  ]);
  for (const r of [acc, prod, log]) if (r.error) return new Response(`DB error: ${r.error.message}`, { status: 500 });

  type AccRow = { user_id: string; trial_started_at: string; paid_until: string | null; bonus_days: number; email_opt_out: boolean; setupDone: unknown };
  const accounts = new Map<string, AccRow>();
  for (const a of (acc.data ?? []) as AccRow[]) accounts.set(a.user_id, a);
  // products can belong to accounts older than `since`, so fetch those too
  const missing = [...new Set((prod.data ?? []).map((p) => p.user_id as string))].filter((u) => !accounts.has(u));
  if (missing.length) {
    const more = await db.from("accounts").select("user_id, trial_started_at, paid_until, bonus_days, email_opt_out, data->setupDone").in("user_id", missing);
    for (const a of (more.data ?? []) as AccRow[]) accounts.set(a.user_id, a);
  }

  const rows: TrialRow[] = [];
  for (const a of accounts.values()) {
    if (a.email_opt_out) continue;
    // only mention Exam Rescue to students who actually set it up
    if (a.setupDone === true || a.setupDone === "true")
      rows.push({ userId: a.user_id, tool: "exam-rescue", trialStartedAt: a.trial_started_at, paidUntil: a.paid_until, bonusDays: a.bonus_days });
  }
  for (const p of prod.data ?? []) {
    const a = accounts.get(p.user_id);
    if (!a || a.email_opt_out) continue;
    rows.push({ userId: p.user_id, tool: p.product as Tool, trialStartedAt: p.trial_started_at, paidUntil: p.paid_until, bonusDays: a.bonus_days });
  }
  const sent = new Set((log.data ?? []).map((l) => `${l.user_id}|${l.kind}|${l.tool}`));
  const due = dueEmails(rows, now, sent);
  if (!due.size) return Response.json({ sent: 0, due: 0 });

  const emails = new Map<string, string>();
  for (const id of due.keys()) {
    const { data } = await db.auth.admin.getUserById(id);
    if (data.user?.email) emails.set(id, data.user.email);
  }

  const promo = PROMO_CODE ? { code: PROMO_CODE, text: PROMO_TEXT || "10% off your pass." } : undefined;
  const results: { to: string; kind: Kind; tools: Tool[]; ok: boolean }[] = [];
  for (const [userId, groups] of due) {
    const to = emails.get(userId);
    if (!to) continue;
    const unsub = `${SITE}/api/unsubscribe?u=${userId}&t=${unsubscribeToken(userId, SUPABASE_SERVICE_ROLE_KEY)}`;
    for (const g of groups) {
      if (dry) {
        results.push({ to: to.replace(/^(.).*(@.*)$/, "$1…$2"), kind: g.kind, tools: g.tools, ok: true });
        continue;
      }
      // record first, so a crash can never cause a second copy
      const { error: logErr } = await db.from("email_log").insert(g.tools.map((tool) => ({ user_id: userId, kind: g.kind, tool })));
      if (logErr) continue; // already sent by another run
      const { subject, html } = buildEmail(g.kind, g.tools, unsub, promo);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: FROM,
          to,
          subject,
          html,
          headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        }),
      });
      if (!res.ok) await db.from("email_log").delete().eq("user_id", userId).eq("kind", g.kind).in("tool", g.tools); // retry tomorrow
      results.push({ to: to.replace(/^(.).*(@.*)$/, "$1…$2"), kind: g.kind, tools: g.tools, ok: res.ok });
    }
  }
  return Response.json({ dry, sent: results.filter((r) => r.ok).length, results });
}
