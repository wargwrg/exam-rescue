import type { ReactNode } from "react";
import { useStore } from "../lib/store";
import { Icon } from "../components/ui";
import { AppShell } from "../components/AppShell";

const P = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
export const SbIcon = {
  work: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 13h18" /></svg>
  ),
  income: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /><path d="M4 21h16" /></svg>
  ),
  spend: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></svg>
  ),
  budget: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M21 12a9 9 0 11-9-9v9z" /><path d="M14 3.3A9 9 0 0120.7 10H14z" /></svg>
  ),
  savings: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M5 11c0-3.3 3.1-6 7-6s7 2.7 7 6c0 2-1 3.6-2.6 4.7V19h-3v-2h-3v2H7.6v-3.3A5.7 5.7 0 015 11z" /><circle cx="15" cy="10" r=".5" /></svg>
  ),
  balance: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M12 3v18M5 21h14M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z" /></svg>
  ),
  scenario: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
  ),
  more: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></svg>
  ),
};

export const SB_PAGES = [
  { key: "overview", path: "sb", label: "Overview", icon: Icon.dashboard, blurb: "Money, work and study at a glance" },
  { key: "work", path: "sb/work", label: "Work schedule", icon: SbIcon.work, blurb: "Shifts, hours and earnings" },
  { key: "income", path: "sb/income", label: "Income", icon: SbIcon.income, blurb: "Expected and received pay" },
  { key: "expenses", path: "sb/expenses", label: "Expenses", icon: SbIcon.spend, blurb: "Spending and recurring bills" },
  { key: "budget", path: "sb/budget", label: "Budget", icon: SbIcon.budget, blurb: "Monthly budgets by category" },
  { key: "savings", path: "sb/savings", label: "Savings", icon: SbIcon.savings, blurb: "Goals and progress" },
  { key: "balance", path: "sb/balance", label: "Work–study balance", icon: SbIcon.balance, blurb: "Time for work, study and you" },
  { key: "scenarios", path: "sb/scenarios", label: "Scenario calculator", icon: SbIcon.scenario, blurb: "What if I work more or less?" },
  { key: "settings", path: "sb/settings", label: "Settings", icon: Icon.gear, blurb: "Currency, jobs, study goals" },
] as const;

const TABS = [
  { key: "overview", path: "sb", label: "Overview", icon: Icon.dashboard },
  { key: "work", path: "sb/work", label: "Work", icon: SbIcon.work },
  { key: "expenses", path: "sb/expenses", label: "Spending", icon: SbIcon.spend },
  { key: "balance", path: "sb/balance", label: "Balance", icon: SbIcon.balance },
  { key: "more", path: "sb/more", label: "More", icon: SbIcon.more },
];

export function SbShell({ active, children }: { active: string; children: ReactNode }) {
  const { sbAccess } = useStore();
  const tabActive = TABS.some((t) => t.key === active) ? active : "more";
  const trial =
    sbAccess.kind === "trial"
      ? { text: `Free trial · ${sbAccess.daysLeft > 1 ? `${sbAccess.daysLeft} days left` : `${sbAccess.hoursLeft}h left`}`, href: "#/sb/unlock", cta: "Unlock" }
      : null;
  return (
    <AppShell tool="balance" name="Student Balance" sidebar={SB_PAGES} tabs={TABS} active={active} tabActive={tabActive} trial={trial}>
      {children}
    </AppShell>
  );
}

/** Phone "More" page: every Student Balance page plus the other tools. */
export function SbMore() {
  return (
    <>
      <header className="pt-7 pb-3">
        <h1 className="m-0 text-[26px] font-extrabold tracking-tight">More</h1>
      </header>
      <ul className="stagger list-none m-0 p-0 flex flex-col gap-2">
        {SB_PAGES.filter((p) => !["overview", "work", "expenses", "balance"].includes(p.key)).map((p) => (
          <li key={p.key}>
            <a href={`#/${p.path}`} className="bg-[var(--bg-FFFFFF)] border border-[var(--bd-E2E8F0)] rounded-2xl px-4 py-3.5 flex items-center gap-3 no-underline text-[var(--tx-0F172A)]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>{p.icon(20)}</span>
              <span className="flex-1">
                <b className="block text-[15px]">{p.label}</b>
                <span className="text-xs text-[var(--tx-475569)]">{p.blurb}</span>
              </span>
              {Icon.chevron()}
            </a>
          </li>
        ))}
        <li>
          <a href="#/hub" className="bg-[var(--bg-FFFFFF)] border border-[var(--bd-E2E8F0)] rounded-2xl px-4 py-3.5 flex items-center gap-3 no-underline text-[var(--tx-0F172A)]">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>{Icon.apps(20)}</span>
            <span className="flex-1">
              <b className="block text-[15px]">All Clutch Up! tools</b>
              <span className="text-xs text-[var(--tx-475569)]">Exam Rescue, Coursework Command, account and billing</span>
            </span>
            {Icon.chevron()}
          </a>
        </li>
      </ul>
    </>
  );
}
