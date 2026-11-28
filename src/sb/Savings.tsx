import { useState } from "react";
import { useStore } from "../lib/store";
import { fmtShort } from "../lib/dates";
import { goalCalc } from "../lib/sb/engine";
import { Bar, Card, Icon, PageHeader } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { askConfirm } from "../components/Confirm";
import { ContributionSheet, GoalSheet } from "./Sheets";
import { Section, useMoney } from "./ui";
import { Hero, Num, PercentRing } from "../components/fx";
import { EmptyState } from "../components/fx";
import { SbIcon } from "./SbShell";

export function SbSavings() {
  const { sb, today, updateSb } = useStore();
  const fmt = useMoney();
  const [edit, setEdit] = useState<string | null | undefined>(undefined);
  const [add, setAdd] = useState<string | null>(null);
  const goals = sb.goals.map((g) => ({ g, c: goalCalc(sb, g.id, today)! }));
  const contribs = [...sb.contributions].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader
        eyebrow="Goals and progress"
        title="Savings"
        right={
          <div className="flex items-center gap-1">
            <button onClick={() => setEdit(null)} className="h-11 px-3.5 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm flex items-center gap-1.5">
              {Icon.plus(18)} Goal
            </button>
            <AppsLink />
          </div>
        }
      />
      <div className="flex flex-col gap-4">
        {goals.length === 0 && (
          <EmptyState
            icon={SbIcon.savings(24)}
            title="No savings goals yet"
            body="Set a goal (a laptop, a holiday, driving lessons, an emergency fund) and see what to put aside each month."
            action={
              <button onClick={() => setEdit(null)} className="h-10 px-4 rounded-xl bg-[#2563EB] text-white font-bold text-sm">
                Create a goal
              </button>
            }
          />
        )}
        {goals.length > 0 && (
          <Hero
            kicker="Saved towards your goals"
            value={<Num value={goals.reduce((a, x) => a + x.c.saved, 0)} format={fmt} />}
            sub={`of ${fmt(goals.reduce((a, x) => a + x.g.target, 0))} across ${goals.length} goal${goals.length === 1 ? "" : "s"}`}
            ring={{
              pct: Math.min(100, (goals.reduce((a, x) => a + Math.min(x.c.saved, x.g.target), 0) / Math.max(1, goals.reduce((a, x) => a + x.g.target, 0))) * 100),
              label: "Share of all goals saved",
              caption: "saved",
            }}
            stats={[
              { label: "Reached", value: `${goals.filter((x) => x.c.done).length}` },
              { label: "At risk", value: `${goals.filter((x) => x.c.atRisk && !x.c.done).length}` },
              { label: "Left to save", value: fmt(goals.reduce((a, x) => a + x.c.remaining, 0)) },
            ]}
          />
        )}
        <div className="stagger grid grid-cols-1 gap-3 lg:grid-cols-2">
          {goals.map(({ g, c }) => (
            <Card key={g.id} className="p-4 flex flex-col gap-2.5">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <h2 className="m-0 text-lg font-extrabold truncate">{g.title}</h2>
                  <span className="text-xs text-[var(--tx-475569)]">{g.targetDate ? `Target ${fmtShort(g.targetDate)} ${g.targetDate.slice(0, 4)}` : "No target date"}</span>
                </div>
                <span className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${c.done ? "bg-[var(--bg-DCFCE7)] text-[var(--tx-14532D)]" : c.atRisk ? "bg-[var(--bg-FEF3C7)] text-[var(--tx-78350F)]" : "bg-[var(--bg-DBEAFE)] text-[var(--tx-1E3A8A)]"}`}>
                  {c.done ? "Reached" : c.atRisk ? "At risk" : "On track"}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <PercentRing pct={c.pct} size={84} stroke={9} textClass="text-[18px]" color={c.done ? "#16A34A" : c.atRisk ? "#D97706" : "var(--accent)"} label={`${c.pct} percent saved`} />
                <div className="flex flex-col">
                  <span className="text-[26px] font-extrabold text-[var(--tx-15803D)] tabular-nums">
                    <Num value={c.saved} format={fmt} />
                  </span>
                  <span className="text-sm text-[var(--tx-475569)]">of {fmt(g.target)}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[var(--tx-334155)]">
                <span>Left to save: <b>{fmt(c.remaining)}</b></span>
                <span>Needed per month: <b>{c.requiredMonthly === null ? "—" : fmt(c.requiredMonthly)}</b></span>
                <span>Your recent pace: <b>{fmt(c.avgMonthly)}/month</b></span>
                <span>Forecast: <b>{c.done ? "done" : c.projectedDate ? fmtShort(c.projectedDate) + " " + c.projectedDate.slice(0, 4) : "add savings to see"}</b></span>
              </div>
              <div className="flex gap-2">
                {!c.done && (
                  <button onClick={() => setAdd(g.id)} className="h-10 px-4 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm">
                    Add money
                  </button>
                )}
                <button onClick={() => setEdit(g.id)} className="h-10 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm">
                  Edit
                </button>
              </div>
            </Card>
          ))}
        </div>
        {contribs.length > 0 && (
          <Section title="Savings history">
            <ul className="list-none m-0 p-0 flex flex-col">
              {contribs.slice(0, 30).map((x) => (
                <li key={x.id} className="flex items-center gap-3 text-sm py-2 border-b border-[var(--bd-F1F5F9)]">
                  <span className="w-14 text-xs font-bold text-[var(--tx-475569)]">{fmtShort(x.date)}</span>
                  <span className="flex-1 truncate">{sb.goals.find((g) => g.id === x.goalId)?.title}</span>
                  <b className="text-[var(--tx-15803D)]">+{fmt(x.amount)}</b>
                  <button
                    aria-label="Delete this contribution"
                    onClick={async () => {
                      if (await askConfirm("Delete this savings entry?", "Delete")) updateSb((d) => void (d.contributions = d.contributions.filter((c) => c.id !== x.id)));
                    }}
                    className="text-[var(--tx-94A3B8)] hover:text-[var(--tx-B91C1C)]"
                  >
                    {Icon.trash(16)}
                  </button>
                </li>
              ))}
            </ul>
            <p className="m-0 text-xs text-[var(--tx-475569)]">Each entry counts towards one goal only. Savings are never counted as spending.</p>
          </Section>
        )}
      </div>
      <GoalSheet open={edit !== undefined} onClose={() => setEdit(undefined)} editId={edit ?? null} />
      <ContributionSheet goalId={add} onClose={() => setAdd(null)} />
    </>
  );
}
