import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { addDays, diffDays, fmtShort } from "../lib/dates";
import { addMonths, monthMoney, monthOf, monthlyEquivalent, occurrences, r2 } from "../lib/sb/engine";
import { CATEGORIES, type Category } from "../lib/sb/types";
import { Icon, PageHeader } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { askConfirm } from "../components/Confirm";
import { ExpenseSheet, RecurringSheet } from "./Sheets";
import { HBars, Section, Stat, selectCls, useMoney } from "./ui";
import { payRecurring } from "./actions";
import { EmptyState } from "../components/fx";
import { SbIcon } from "./SbShell";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function SbExpenses() {
  const { sb, today, nowMinutes, updateSb } = useStore();
  const fmt = useMoney();
  const [month, setMonth] = useState(monthOf(today));
  const [cat, setCat] = useState<Category | "">("");
  const [edit, setEdit] = useState<string | null | undefined>(undefined);
  const [recEdit, setRecEdit] = useState<string | null | undefined>(undefined);
  const mm = monthMoney(sb, month, today, nowMinutes);
  const prev = monthMoney(sb, addMonths(month, -1), today, nowMinutes);
  const isCurrent = month === monthOf(today);
  const daysSoFar = isCurrent ? Number(today.slice(8, 10)) : Number(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate());
  const top = CATEGORIES.map((c) => [c, mm.byCategory[c]] as const).sort((a, b) => b[1] - a[1])[0];
  const change = prev.spent > 0 ? Math.round(((mm.spent - prev.spent) / prev.spent) * 100) : null;
  const list = useMemo(
    () => sb.expenses.filter((e) => monthOf(e.date) === month && (!cat || e.category === cat)).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    [sb.expenses, month, cat],
  );
  const upcoming = sb.recurring.flatMap((r) => occurrences(r, today, addDays(today, 30)).map((date) => ({ r, date }))).sort((a, b) => a.date.localeCompare(b.date));
  const monthlyFixed = r2(sb.recurring.reduce((a, r) => a + monthlyEquivalent(r), 0));

  return (
    <>
      <PageHeader
        eyebrow="Spending and recurring bills"
        title="Expenses"
        right={
          <div className="flex items-center gap-1">
            <button onClick={() => setEdit(null)} className="h-11 px-3.5 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm flex items-center gap-1.5">
              {Icon.plus(18)} Expense
            </button>
            <AppsLink />
          </div>
        }
      />
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))} className="w-11 h-11 flex items-center justify-center">
            {Icon.back(20)}
          </button>
          <span className="font-extrabold text-[15px]">
            {MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}
          </span>
          <button aria-label="Next month" disabled={isCurrent} onClick={() => setMonth(addMonths(month, 1))} className="w-11 h-11 flex items-center justify-center disabled:opacity-30">
            {Icon.chevron(20)}
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Spent" value={fmt(mm.spent)} sub={change === null ? "no data for last month" : `${change > 0 ? "+" : ""}${change}% vs last month`} tone="#B45309" />
          <Stat label="Per day" value={fmt(mm.spent / Math.max(1, daysSoFar))} sub={`over ${daysSoFar} days`} />
          <Stat label="Biggest category" value={top && top[1] > 0 ? top[0] : "—"} sub={top && top[1] > 0 ? fmt(top[1]) : "nothing yet"} />
          <Stat label="Bills next 30 days" value={fmt(upcoming.reduce((a, u) => a + u.r.amount, 0))} sub={`${fmt(monthlyFixed)} a month in fixed costs`} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr] items-start">
          <Section
            title="Transactions"
            right={
              <select aria-label="Filter by category" className={selectCls.replace("w-full", "w-40").replace("h-11", "h-9")} value={cat} onChange={(e) => setCat(e.target.value as Category | "")}>
                <option value="">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            }
          >
            {list.length === 0 ? (
              <EmptyState icon={SbIcon.spend(24)} title={`No expenses ${cat ? `in ${cat} ` : ""}this month`} body="Add what you spend and it shows up here, sorted by category." />
            ) : (
              <ul className="list-none m-0 p-0 flex flex-col">
                {list.map((e) => (
                  <li key={e.id}>
                    <button onClick={() => setEdit(e.id)} className="w-full flex items-center gap-3 text-left text-sm py-2.5 border-b border-[var(--bd-F1F5F9)] min-h-11">
                      <span className="w-14 text-xs font-bold text-[var(--tx-475569)] shrink-0">{fmtShort(e.date)}</span>
                      <span className="flex-1 min-w-0">
                        <b className="block truncate">{e.description || e.category}</b>
                        <span className="text-xs text-[var(--tx-475569)]">
                          {e.category} · {e.method}
                          {e.recurringId ? " · recurring" : ""}
                        </span>
                      </span>
                      <b>{fmt(e.amount)}</b>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <div className="flex flex-col gap-4">
            <Section title="By category">
              {mm.spent === 0 ? (
                <p className="m-0 text-sm text-[var(--tx-475569)]">Nothing spent this month.</p>
              ) : (
                <HBars
                  fmt={fmt}
                  rows={CATEGORIES.filter((c) => mm.byCategory[c] > 0)
                    .sort((a, b) => mm.byCategory[b] - mm.byCategory[a])
                    .map((c) => ({ label: `${c} · ${Math.round((mm.byCategory[c] / mm.spent) * 100)}%`, value: mm.byCategory[c], color: "#D97706" }))}
                />
              )}
            </Section>
            <Section
              title="Recurring costs"
              right={
                <button onClick={() => setRecEdit(null)} className="text-[13px] font-bold text-[var(--tx-1D4ED8)]">
                  + Add
                </button>
              }
            >
              {sb.recurring.length === 0 && <p className="m-0 text-sm text-[var(--tx-475569)]">Add bills like your phone, gym or subscriptions to see what's coming.</p>}
              {sb.recurring.map((r) => {
                const due = r.active ? diffDays(r.nextDate, today) : null;
                return (
                  <div key={r.id} className={`flex items-center gap-2 text-sm border border-[var(--bd-E2E8F0)] rounded-xl px-3 py-2 ${r.active ? "" : "opacity-50"}`}>
                    <button onClick={() => setRecEdit(r.id)} className="flex-1 min-w-0 text-left">
                      <b className="block truncate">{r.name}</b>
                      <span className="text-xs text-[var(--tx-475569)]">
                        {fmt(r.amount)} {r.frequency} · {r.active ? (due! < 0 ? `overdue since ${fmtShort(r.nextDate)}` : due === 0 ? "due today" : `next ${fmtShort(r.nextDate)}`) : "paused in your plan"}
                      </span>
                    </button>
                    {r.active && due! <= 7 && (
                      <button
                        onClick={async () => {
                          if (await askConfirm(`Record ${r.name} (${fmt(r.amount)}) as paid? It's added to your expenses and the next date moves on.`, "Mark paid", false)) updateSb((d) => payRecurring(d, r.id, today));
                        }}
                        className="h-9 px-3 rounded-lg border border-[var(--bd-CBD5E1)] text-xs font-bold"
                      >
                        Mark paid
                      </button>
                    )}
                  </div>
                );
              })}
              {sb.recurring.length > 0 && <p className="m-0 text-xs text-[var(--tx-475569)]">Recurring costs only count as spending once you mark them paid, so nothing is counted twice.</p>}
            </Section>
          </div>
        </div>
      </div>
      <ExpenseSheet open={edit !== undefined} onClose={() => setEdit(undefined)} editId={edit ?? null} />
      <RecurringSheet open={recEdit !== undefined} onClose={() => setRecEdit(undefined)} editId={recEdit ?? null} />
    </>
  );
}
