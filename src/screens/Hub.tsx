// Clutch Up! home: every tool, the student's account and billing in one place.
import { useState } from "react";
import { useStore } from "../lib/store";
import { DEMO_MODE, TRIAL_DAYS, signOut, type ProductAccess } from "../lib/backend";
import { OFFERS, PASS_MONTHS, type ToolId } from "../lib/pricing";
import { fmtShort, toISO } from "../lib/dates";
import { go } from "../lib/router";
import { Card, Logo } from "../components/ui";
import { askConfirm } from "../components/Confirm";
import { OfferList, RedeemBox } from "../components/Offers";
import { PaidReturn } from "../sb/Unlock";
import { LegalLinks } from "./Legal";
import { AppearanceRow } from "../components/fx";
import { Icon } from "../components/ui";
import { SbIcon } from "../sb/SbShell";

const TOOL_CLS: Record<ToolId, string> = { "exam-rescue": "tool-er", coursework: "tool-cw", balance: "tool-sb" };
const TOOL_ICON: Record<ToolId, React.ReactNode> = { "exam-rescue": Icon.plan(22), coursework: Icon.topics(22), balance: SbIcon.balance(22) };

export function accessText(a: ProductAccess | null): { text: string; tone: "green" | "amber" | "red" | "grey" } {
  if (!a || a.kind === "none") return { text: `Not started · ${TRIAL_DAYS}-day free trial`, tone: "grey" };
  if (a.kind === "paid") return { text: `Active until ${fmtShort(toISO(new Date(a.until)))} ${a.until.slice(0, 4)}`, tone: "green" };
  if (a.kind === "trial") return { text: `Free trial · ${a.daysLeft > 1 ? `${a.daysLeft} days left` : `${a.hoursLeft}h left`}`, tone: "amber" };
  return { text: "Trial ended", tone: "red" };
}

const TONE = { green: "bg-[var(--bg-DCFCE7)] text-[var(--tx-14532D)]", amber: "bg-[var(--bg-FEF3C7)] text-[var(--tx-78350F)]", red: "bg-[var(--bg-FEE2E2)] text-[var(--tx-7F1D1D)]", grey: "bg-[var(--bg-E2E8F0)] text-[var(--tx-334155)]" };

/** Back from a bundle checkout: waits until the newly bought tools show as paid. */
export function HubPaid() {
  const { ownedTools } = useStore();
  const [before] = useState(ownedTools.length);
  return <PaidReturn next="hub" isPaid={ownedTools.length > before || ownedTools.length === 3} name="your tools" />;
}

export function Hub() {
  const { account, access, cwAccess, sbAccess, data, cw, cwPlan, plan, sb, setAccount } = useStore();
  const [busy, setBusy] = useState(false);

  const out = async () => {
    if (!(await askConfirm(DEMO_MODE ? "Reset the demo? This clears everything saved in this browser." : "Sign out? Your plans stay saved in your account.", DEMO_MODE ? "Reset demo" : "Sign out", DEMO_MODE))) return;
    setBusy(true);
    await signOut();
    setAccount(null);
    go("");
  };

  const tools: { id: ToolId; blurb: string; href: string; cta: string; a: ProductAccess | null; stat: string; unlock: string }[] = [
    {
      id: "exam-rescue",
      blurb: "A day-by-day revision plan that protects every exam.",
      href: data.setupDone ? "#/today" : "#/setup/exams",
      cta: data.setupDone ? "Open" : "Set up",
      a: access,
      stat: data.setupDone ? `${plan.subjects.filter((s) => s.open).length} exams · ${plan.sessions.filter((s) => s.date === plan.today && s.kind !== "buffer").length} sessions today` : "Not set up yet",
      unlock: "#/unlock",
    },
    {
      id: "coursework",
      blurb: "Your assignments. Your deadlines. Your plan. All under control.",
      href: "#/cc",
      cta: cw.setupDone ? "Open" : "Start",
      a: cwAccess,
      stat: cw.setupDone ? `${cwPlan.totals.active} active · ${cwPlan.totals.dueThisWeek} due this week` : "Add your first assignment in under 5 minutes",
      unlock: "#/cc/unlock",
    },
    {
      id: "balance",
      blurb: "Balance your shifts, your money and your studies.",
      href: "#/sb",
      cta: sb.setupDone ? "Open" : "Start",
      a: sbAccess,
      stat: sb.setupDone ? `${sb.jobs.length} job${sb.jobs.length === 1 ? "" : "s"} · ${sb.goals.length} savings goal${sb.goals.length === 1 ? "" : "s"}` : "Set up in under 10 minutes",
      unlock: "#/sb/unlock",
    },
  ];

  return (
    <div className="tool-hub app-bg relative min-h-screen">
      <div aria-hidden="true" className="app-glow" />
      <div className="sidebar relative z-[1] overflow-hidden text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "linear-gradient(180deg, black, transparent)",
            WebkitMaskImage: "linear-gradient(180deg, black, transparent)",
          }}
        />
        <div className="relative max-w-[920px] mx-auto px-5 lg:px-8 pt-8 pb-12 flex flex-col gap-6">
          <Logo size={20} subtitle={false} />
          <div>
            <h1 className="m-0 text-[28px] lg:text-[34px] font-extrabold tracking-tight">{data.name ? `Hi ${data.name}` : "Your Clutch Up! tools"}</h1>
            <p className="m-0 mt-1 text-[#CBD5E1] text-[15px]">One account for revision, coursework, work and money. Switch tools any time without signing in again.</p>
          </div>
        </div>
      </div>
      <main className="screen-enter relative z-[1] max-w-[920px] mx-auto px-5 lg:px-8 -mt-6 pb-16 flex flex-col gap-6">
        <section aria-label="Tools" className="stagger grid gap-3 lg:grid-cols-3">
          {tools.map((t) => {
            const s = accessText(t.a);
            return (
              <Card key={t.id} className={`${TOOL_CLS[t.id]} relative overflow-hidden p-5 flex flex-col gap-3`}>
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px]" style={{ background: "var(--accent)" }} />
                <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                  {TOOL_ICON[t.id]}
                </span>
                <div className="flex flex-col gap-1">
                  <h2 className="m-0 text-lg font-extrabold">{OFFERS[t.id].name.replace(" pass", "")}</h2>
                  <p className="m-0 text-sm text-[var(--tx-475569)] leading-snug">{t.blurb}</p>
                </div>
                <span className={`self-start text-[11px] font-bold px-2 py-[3px] rounded-full ${TONE[s.tone]}`}>{s.text}</span>
                <span className="text-xs text-[var(--tx-475569)]">{t.stat}</span>
                <a href={t.href} className="mt-auto h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm flex items-center justify-center gap-1.5 no-underline shadow-[0_8px_18px_-10px_rgba(37,99,235,0.8)] transition-colors">
                  {t.cta}
                </a>
              </Card>
            );
          })}
        </section>

        <section aria-labelledby="billing" className="flex flex-col gap-2">
          <h2 id="billing" className="m-0 text-[19px] font-extrabold tracking-tight">
            Passes & billing
          </h2>
          <Card className="divide-y divide-[var(--bd-E2E8F0)]">
            {tools.map((t) => {
              const s = accessText(t.a);
              return (
                <div key={t.id} className="p-4 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[180px] flex flex-col gap-0.5">
                    <span className="font-bold text-[15px]">{OFFERS[t.id].name}</span>
                    <span className="text-xs text-[var(--tx-475569)]">
                      {OFFERS[t.id].label} · {PASS_MONTHS} months · pay once, no subscription
                    </span>
                  </div>
                  <span className={`text-[11px] font-bold px-2 py-[3px] rounded-full ${TONE[s.tone]}`}>{s.text}</span>
                </div>
              );
            })}
          </Card>
          <h3 className="m-0 mt-3 text-[15px] font-extrabold">Ways to unlock</h3>
          <OfferList />
          {!DEMO_MODE && <RedeemBox />}
          <p className="m-0 text-xs text-[var(--tx-475569)]">Each tool has its own pass. Buying one never unlocks or removes another, and bundles simply unlock several at once.</p>
        </section>

        <section aria-labelledby="acct" className="flex flex-col gap-2">
          <h2 id="acct" className="m-0 text-[19px] font-extrabold tracking-tight">
            Account
          </h2>
          <Card className="p-4">
            <AppearanceRow />
          </Card>
          <Card className="p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[180px] flex flex-col gap-0.5">
              <span className="text-xs font-bold text-[var(--tx-475569)] uppercase tracking-wide">Signed in as</span>
              <span className="font-semibold">{DEMO_MODE ? "Demo (this browser only)" : account?.email ?? "Your account"}</span>
            </div>
            <button disabled={busy} onClick={out} className="h-10 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm">
              {DEMO_MODE ? "Reset demo" : "Sign out"}
            </button>
          </Card>
        </section>
        <LegalLinks className="mt-8" />
      </main>
    </div>
  );
}
