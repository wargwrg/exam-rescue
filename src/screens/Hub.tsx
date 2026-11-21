// Clutch Up! home: every tool, the student's account and billing in one place.
import { useState } from "react";
import { useStore } from "../lib/store";
import { DEMO_MODE, PRICE_LABEL, CW_PRICE_LABEL, TRIAL_DAYS, signOut, type ProductAccess } from "../lib/backend";
import { fmtShort, toISO } from "../lib/dates";
import { go } from "../lib/router";
import { Card, Icon, Logo } from "../components/ui";
import { askConfirm } from "../components/Confirm";

export function accessText(a: ProductAccess | null): { text: string; tone: "green" | "amber" | "red" | "grey" } {
  if (!a || a.kind === "none") return { text: `Not started · ${TRIAL_DAYS}-day free trial`, tone: "grey" };
  if (a.kind === "paid") return { text: `Active until ${fmtShort(toISO(new Date(a.until)))}`, tone: "green" };
  if (a.kind === "trial") return { text: `Free trial · ${a.daysLeft > 1 ? `${a.daysLeft} days left` : `${a.hoursLeft}h left`}`, tone: "amber" };
  return { text: "Trial ended", tone: "red" };
}

const TONE = { green: "bg-[#DCFCE7] text-[#14532D]", amber: "bg-[#FEF3C7] text-[#78350F]", red: "bg-[#FEE2E2] text-[#7F1D1D]", grey: "bg-[#E2E8F0] text-[#334155]" };

export function Hub() {
  const { account, access, cwAccess, data, cw, cwPlan, plan, setAccount } = useStore();
  const [busy, setBusy] = useState(false);
  const er = accessText(access);
  const cc = accessText(cwAccess);

  const out = async () => {
    if (!(await askConfirm(DEMO_MODE ? "Reset the demo? This clears everything saved in this browser." : "Sign out? Your plans stay saved in your account.", DEMO_MODE ? "Reset demo" : "Sign out", DEMO_MODE))) return;
    setBusy(true);
    await signOut();
    setAccount(null);
    go("");
  };

  const tools = [
    {
      key: "er",
      name: "Exam Rescue",
      blurb: "A day-by-day revision plan that protects every exam.",
      href: data.setupDone ? "#/today" : "#/setup/exams",
      cta: data.setupDone ? "Open" : "Set up",
      status: er,
      stat: data.setupDone ? `${plan.subjects.filter((s) => s.open).length} exams · ${plan.sessions.filter((s) => s.date === plan.today && s.kind !== "buffer").length} sessions today` : "Not set up yet",
    },
    {
      key: "cc",
      name: "Coursework Command",
      blurb: "Your assignments. Your deadlines. Your plan. All under control.",
      href: "#/cc",
      cta: cw.setupDone ? "Open" : "Start",
      status: cc,
      stat: cw.setupDone ? `${cwPlan.totals.active} active · ${cwPlan.totals.dueThisWeek} due this week` : "Add your first assignment in under 5 minutes",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="bg-[#14213D] text-white">
        <div className="max-w-[880px] mx-auto px-5 lg:px-8 pt-8 pb-10 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <Logo size={20} subtitle={false} />
          </div>
          <div>
            <h1 className="m-0 text-[28px] lg:text-[34px] font-extrabold tracking-tight">{data.name ? `Hi ${data.name}` : "Your Clutch Up! tools"}</h1>
            <p className="m-0 mt-1 text-[#CBD5E1] text-[15px]">One account for everything. Switch tools any time without signing in again.</p>
          </div>
        </div>
      </div>
      <main className="max-w-[880px] mx-auto px-5 lg:px-8 -mt-5 pb-16 flex flex-col gap-6">
        <section aria-label="Tools" className="grid gap-3 lg:grid-cols-3">
          {tools.map((t) => (
            <Card key={t.key} className="p-5 flex flex-col gap-3 shadow-sm">
              <div className="flex flex-col gap-1">
                <h2 className="m-0 text-lg font-extrabold">{t.name}</h2>
                <p className="m-0 text-sm text-[#475569] leading-snug">{t.blurb}</p>
              </div>
              <span className={`self-start text-[11px] font-bold px-2 py-[3px] rounded-full ${TONE[t.status.tone]}`}>{t.status.text}</span>
              <span className="text-xs text-[#475569]">{t.stat}</span>
              <a href={t.href} className="mt-auto h-11 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white font-bold text-sm flex items-center justify-center no-underline">
                {t.cta} {t.name}
              </a>
            </Card>
          ))}
          <Card className="p-5 flex flex-col gap-3 bg-[#F1F5F9] border-dashed">
            <h2 className="m-0 text-lg font-extrabold text-[#334155]">Student Balance</h2>
            <p className="m-0 text-sm text-[#475569] leading-snug">Balance study, work and rest across your week.</p>
            <span className="self-start text-[11px] font-bold px-2 py-[3px] rounded-full bg-[#DBEAFE] text-[#1E3A8A]">Coming soon</span>
          </Card>
        </section>

        <section aria-labelledby="billing" className="flex flex-col gap-2">
          <h2 id="billing" className="m-0 text-[17px] font-extrabold">Subscription & billing</h2>
          <Card className="divide-y divide-[#E2E8F0]">
            {[
              { name: "Exam Rescue season pass", price: PRICE_LABEL, s: er, a: access, unlock: "#/unlock" },
              { name: "Coursework Command pass", price: CW_PRICE_LABEL, s: cc, a: cwAccess, unlock: "#/cc/unlock" },
            ].map((p) => (
              <div key={p.name} className="p-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[180px] flex flex-col gap-1">
                  <span className="font-bold text-[15px]">{p.name}</span>
                  <span className="text-xs text-[#475569]">{p.price} · 12 months · pay once, no subscription</span>
                </div>
                <span className={`text-[11px] font-bold px-2 py-[3px] rounded-full ${TONE[p.s.tone]}`}>{p.s.text}</span>
                {p.a?.kind !== "paid" && (
                  <a href={p.unlock} className="h-10 px-4 rounded-xl border border-[#CBD5E1] text-[#0F172A] font-bold text-sm flex items-center gap-1.5 no-underline">
                    {Icon.lock()} Unlock
                  </a>
                )}
              </div>
            ))}
          </Card>
          <p className="m-0 text-xs text-[#475569]">Each tool is bought separately. Buying one never removes your data in another.</p>
        </section>

        <section aria-labelledby="acct" className="flex flex-col gap-2">
          <h2 id="acct" className="m-0 text-[17px] font-extrabold">Account</h2>
          <Card className="p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[180px] flex flex-col gap-0.5">
              <span className="text-xs font-bold text-[#475569] uppercase tracking-wide">Signed in as</span>
              <span className="font-semibold">{DEMO_MODE ? "Demo (this browser only)" : account?.email ?? "Your account"}</span>
            </div>
            <button disabled={busy} onClick={out} className="h-10 px-4 rounded-xl border border-[#CBD5E1] font-bold text-sm">
              {DEMO_MODE ? "Reset demo" : "Sign out"}
            </button>
          </Card>
        </section>
      </main>
    </div>
  );
}
