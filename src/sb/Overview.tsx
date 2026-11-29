import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { addDays, dayShort, fmtLong, fmtShort, weekStart } from "../lib/dates";
import { addMonths, calcShift, monthMoney, overview, weekBalance } from "../lib/sb/engine";
import { Bar, Card, Icon } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { Alert, HBars, Section, Stat, fmtHours, useMoney } from "./ui";
import { ExpenseSheet, ShiftSheet } from "./Sheets";
import { useAcademic } from "./Academic";
import { tx, bgc } from "../lib/theme";
import { Hero, Num, PercentRing, perDay } from "../components/fx";
import { FirstRunTips } from "../components/FirstRunTips";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function SbOverview() {
  const { sb, today, nowMinutes, studySource } = useStore();
  const fmt = useMoney();
  const [addExp, setAddExp] = useState(false);
  const [addShift, setAddShift] = useState(false);
  const ws = weekStart(today);
  const bal = useMemo(() => weekBalance(sb, ws, studySource), [sb, ws, studySource]);
  const o = useMemo(() => overview(sb, today, nowMinutes, bal, fmt), [sb, today, nowMinutes, bal, fmt]);
  const academic = useAcademic();
  const months = useMemo(() => Array.from({ length: 6 }, (_, i) => monthMoney(sb, addMonths(o.month, i - 5), today, nowMinutes)), [sb, o.month, today, nowMinutes]);
  const maxFlow = Math.max(1, ...months.map((m) => Math.max(m.received, m.spent + m.saved, m.workedGross)));
  const statusColor = bal.totals.status === "overloaded" ? "#DC2626" : bal.totals.status === "tight" ? "#D97706" : "#16A34A";

  return (
    <>
      <header className="pt-6 pb-3 flex justify-between items-start gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-[var(--tx-475569)]">{fmtLong(today)}</span>
          <h1 className="m-0 text-[36px] lg:text-[44px] leading-[1.05] font-medium tracking-[-0.025em]">Your balance</h1>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => setAddExp(true)} className="h-11 px-3.5 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold text-sm flex items-center gap-1.5">
            {Icon.plus(18)} Expense
          </button>
          <button onClick={() => setAddShift(true)} className="hidden sm:flex h-11 px-3.5 rounded-xl border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] font-bold text-sm items-center gap-1.5">
            {Icon.plus(18)} Shift
          </button>
          <AppsLink />
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <FirstRunTips tool="sb" />
        <Hero
          kicker="Left this month"
          icon={Icon.dashboard(16)}
          value={<Num value={o.moneyLeft} format={fmt} />}
          sub={`Forecast ${fmt(o.forecastLeft)} by month end`}
          chart={{ values: perDay(sb.expenses, today, 14, (x) => x.amount), label: "Spending each day for the last two weeks", caption: "Spending, last 2 weeks" }}
          href="#/sb/expenses"
          hrefLabel="See your spending"
          ring={{
            pct: Math.min(100, bal.totals.pct),
            label: `${bal.totals.pct} percent of your usable time is committed this week`,
            caption: bal.totals.status === "overloaded" ? "week: overloaded" : bal.totals.status === "tight" ? "week: tight" : "week: balanced",
          }}
          stats={[
            { label: "Received", value: <Num value={o.mm.received} format={fmt} /> },
            { label: "Spent", value: <Num value={o.mm.spent} format={fmt} /> },
          ]}
        />

        {o.alerts.length > 0 && (
          <section aria-label="Alerts" className="flex flex-col gap-2">
            {o.alerts.slice(0, 5).map((a, i) => (
              <Alert key={i} level={a.level} href={a.href}>
                {a.text}
              </Alert>
            ))}
          </section>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr] items-start">
          <div className="flex flex-col gap-4">
            <Section
              title="Work this week"
              right={
                <a href="#/sb/work" className="text-[13px] font-bold text-[var(--tx-1D4ED8)] no-underline">
                  Schedule
                </a>
              }
            >
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[var(--bg-F1F5F9)] rounded-xl py-2.5">
                  <div className="text-lg font-extrabold">{fmtHours(o.weekWork.paidHours)}</div>
                  <div className="text-[11px] text-[var(--tx-475569)]">paid hours</div>
                </div>
                <div className="bg-[var(--bg-F1F5F9)] rounded-xl py-2.5">
                  <div className="text-lg font-extrabold">{fmt(o.weekWork.gross)}</div>
                  <div className="text-[11px] text-[var(--tx-475569)]">gross estimate</div>
                </div>
                <div className="bg-[var(--bg-F1F5F9)] rounded-xl py-2.5">
                  <div className="text-lg font-extrabold">{o.weekWork.shifts}</div>
                  <div className="text-[11px] text-[var(--tx-475569)]">shifts</div>
                </div>
              </div>
              {o.upcomingShifts.length === 0 ? (
                <p className="m-0 text-sm text-[var(--tx-475569)]">No upcoming shifts in the next two weeks.</p>
              ) : (
                <ul className="list-none m-0 p-0 flex flex-col gap-1.5">
                  {o.upcomingShifts.slice(0, 4).map((s) => {
                    const job = sb.jobs.find((j) => j.id === s.jobId);
                    const c = calcShift(sb, s);
                    return (
                      <li key={s.id} className="flex items-center gap-3 text-sm border border-[var(--bd-E2E8F0)] rounded-xl px-3 py-2">
                        <span className="w-1.5 self-stretch rounded-full" style={{ background: job?.color }} />
                        <span className="flex-1 min-w-0">
                          <b>
                            {dayShort(s.date)} {fmtShort(s.date)}
                          </b>{" "}
                          · {s.start}–{s.end}
                          {c.overnight ? " (+1)" : ""}
                          <span className="block text-xs text-[var(--tx-475569)] truncate">{job?.name}</span>
                        </span>
                        <b className="text-sm">{fmt(c.gross)}</b>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>

            <Section title="Income vs spending (last 6 months)">
              <div className="grid grid-cols-6 gap-2 items-end h-[150px]" role="img" aria-label={months.map((m) => `${m.month}: received ${fmt(m.received)}, spent ${fmt(m.spent)}`).join("; ")}>
                {months.map((m) => (
                  <div key={m.month} className="flex flex-col items-center gap-1 h-full justify-end">
                    <div className="flex gap-1 items-end w-full justify-center" style={{ height: 120 }}>
                      <div className="w-3 rounded-t bg-[#16A34A]" style={{ height: `${(m.received / maxFlow) * 120}px` }} title={`Received ${fmt(m.received)}`} />
                      <div className="w-3 rounded-t bg-[#D97706]" style={{ height: `${(m.spent / maxFlow) * 120}px` }} title={`Spent ${fmt(m.spent)}`} />
                      <div className="w-3 rounded-t bg-[var(--bg-1D4ED8)]" style={{ height: `${(m.saved / maxFlow) * 120}px` }} title={`Saved ${fmt(m.saved)}`} />
                    </div>
                    <span className={`text-[11px] ${m.month === o.month ? "font-extrabold text-[var(--tx-1D4ED8)]" : "text-[var(--tx-64748B)]"}`}>{MONTHS[Number(m.month.slice(5)) - 1]}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-4 text-[11px] text-[var(--tx-475569)]">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#16A34A]" /> Received
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" /> Spent
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--bg-1D4ED8)]" /> Saved
                </span>
              </div>
            </Section>

            <Section
              title="Spending by category"
              right={
                <a href="#/sb/expenses" className="text-[13px] font-bold text-[var(--tx-1D4ED8)] no-underline">
                  All expenses
                </a>
              }
            >
              {o.mm.spent === 0 ? (
                <p className="m-0 text-sm text-[var(--tx-475569)]">No spending logged this month yet. Tap “Expense” to add one in seconds.</p>
              ) : (
                <HBars
                  fmt={fmt}
                  rows={Object.entries(o.mm.byCategory)
                    .filter(([, v]) => v > 0)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => ({ label: k, value: v, color: "#D97706" }))}
                />
              )}
            </Section>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="bg-[var(--bg-FFFFFF)] rounded-2xl p-4 flex flex-col gap-2.5 border-2" style={{ borderColor: statusColor + "55" }}>
              <div className="flex justify-between items-center">
                <h2 className="m-0 text-[16px] font-extrabold tracking-tight">Work–study balance</h2>
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full text-white" style={{ background: statusColor }}>
                  {bal.totals.status === "overloaded" ? "Overloaded" : bal.totals.status === "tight" ? "Tight" : "Balanced"}
                </span>
              </div>
              <span className="text-sm">
                <b>{fmtHours(bal.totals.committed)}</b> of <b>{fmtHours(bal.totals.usable)}</b> usable hours committed this week ({bal.totals.pct}%)
              </span>
              <Bar pct={bal.totals.pct} color={statusColor} />
              <div className="grid grid-cols-2 gap-1 text-xs text-[var(--tx-334155)]">
                <span>Work: {fmtHours(bal.totals.work)}</span>
                <span>Classes: {fmtHours(bal.totals.classes)}</span>
                <span>Study planned: {fmtHours(bal.totals.study)}</span>
                <span>Study target: {fmtHours(bal.totals.studyTarget)}</span>
              </div>
              <a href="#/sb/balance" className="text-[13px] font-bold text-[var(--tx-1D4ED8)] no-underline">
                See the full week →
              </a>
            </div>

            <Section
              title="Savings"
              right={
                <a href="#/sb/savings" className="text-[13px] font-bold text-[var(--tx-1D4ED8)] no-underline">
                  Goals
                </a>
              }
            >
              {o.goals.length === 0 && <p className="m-0 text-sm text-[var(--tx-475569)]">No savings goals yet.</p>}
              {o.goals.map((g) => {
                const goal = sb.goals.find((x) => x.id === g.goalId)!;
                return (
                  <a key={g.goalId} href="#/sb/savings" className="flex items-center gap-3 no-underline text-[var(--tx-0F172A)]">
                    <PercentRing pct={g.pct} size={52} stroke={6} textClass="text-[12px]" color={g.atRisk ? "#D97706" : "var(--accent)"} />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <b className="truncate text-sm">{goal.title}</b>
                      <span className="text-[var(--tx-475569)] text-xs">
                        {fmt(g.saved)} of {fmt(goal.target)}
                        {g.atRisk ? " · at risk" : ""}
                      </span>
                    </span>
                  </a>
                );
              })}
            </Section>

            <Section title="Coming up">
              {o.upcomingRecurring.length === 0 && academic.items.length === 0 && <p className="m-0 text-sm text-[var(--tx-475569)]">Nothing in the next 30 days.</p>}
              <ul className="list-none m-0 p-0 flex flex-col gap-1.5 text-sm">
                {[
                  ...o.upcomingRecurring.slice(0, 5).map((u) => ({ date: u.date, text: `${u.r.name} · ${fmt(u.r.amount)}`, tone: "#B45309", href: "#/sb/expenses" })),
                  ...academic.items.filter((x) => x.date <= addDays(today, 30)).map((x) => ({ date: x.date, text: x.text, tone: "#1D4ED8", href: x.href })),
                ]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .slice(0, 8)
                  .map((x, i) => (
                    <li key={i}>
                      <a href={x.href} className="flex gap-2 no-underline text-[var(--tx-0F172A)]">
                        <span className="w-14 shrink-0 text-xs font-bold" style={{ color: tx(x.tone) }}>
                          {fmtShort(x.date)}
                        </span>
                        <span className="truncate">{x.text}</span>
                      </a>
                    </li>
                  ))}
              </ul>
              {academic.note && <p className="m-0 text-xs text-[var(--tx-475569)]">{academic.note}</p>}
            </Section>
          </aside>
        </div>
      </div>
      <ExpenseSheet open={addExp} onClose={() => setAddExp(false)} />
      <ShiftSheet open={addShift} onClose={() => setAddShift(false)} />
    </>
  );
}
