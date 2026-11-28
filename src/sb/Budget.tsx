import { useState } from "react";
import { useStore } from "../lib/store";
import { budgetLines, monthMoney, monthOf, r2 } from "../lib/sb/engine";
import { CATEGORIES, type Category } from "../lib/sb/types";
import { Bar, Card, PageHeader, inputCls } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { Section, Stat, TONE_BG, parseAmount, useMoney } from "./ui";
import { EmptyState } from "../components/fx";
import { SbIcon } from "./SbShell";
import { Hero, Num } from "../components/fx";

export function SbBudget() {
  const { sb, updateSb, today, nowMinutes } = useStore();
  const fmt = useMoney();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Partial<Record<Category, string>>>({});
  const [err, setErr] = useState<string | null>(null);
  const mm = monthMoney(sb, monthOf(today), today, nowMinutes);
  const lines = budgetLines(sb, mm);
  const total = r2(lines.reduce((a, l) => a + l.budget, 0));
  const spentInBudget = r2(lines.reduce((a, l) => a + l.spent, 0));
  const unbudgeted = r2(mm.spent - spentInBudget);
  const daysInMonth = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate();
  const monthShare = Math.round((Number(today.slice(8, 10)) / daysInMonth) * 100);

  const start = () => {
    setDraft(Object.fromEntries(CATEGORIES.map((c) => [c, sb.budgets[c] ? String(sb.budgets[c]) : ""])));
    setErr(null);
    setEditing(true);
  };
  const save = () => {
    const next: Partial<Record<Category, number>> = {};
    for (const c of CATEGORIES) {
      const v = (draft[c] ?? "").trim();
      if (!v) continue;
      const n = parseAmount(v);
      if (n === null) return setErr(`${c}: enter a number, or leave it empty.`);
      if (n > 0) next[c] = n;
    }
    updateSb((d) => void (d.budgets = next));
    setEditing(false);
  };

  return (
    <>
      <PageHeader eyebrow="This month" title="Budget" right={<AppsLink />} />
      <div className="flex flex-col gap-4">
        <Hero
          kicker="Left in your budget"
          value={<Num value={total - spentInBudget} format={fmt} />}
          sub={total ? `${fmt(spentInBudget)} of ${fmt(total)} spent · ${monthShare}% of the month gone` : "Set budgets to see how much is left"}
          ring={total ? { pct: Math.min(100, (spentInBudget / total) * 100), label: "Share of your budget spent", caption: "used" } : undefined}
          icon={SbIcon.budget(30)}
          stats={[
            { label: "Budgeted", value: fmt(total) },
            { label: "Spent in budget", value: fmt(spentInBudget) },
            { label: "Outside budgets", value: fmt(unbudgeted) },
          ]}
        />

        {editing ? (
          <Section title="Set monthly budgets">
            <p className="m-0 text-xs text-[var(--tx-475569)]">Leave a category empty to not budget it. Savings goals aren't spending, so they don't need a budget.</p>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {CATEGORIES.map((c) => (
                <label key={c} className="flex flex-col gap-1 text-xs font-bold text-[var(--tx-475569)]">
                  {c}
                  <input type="number" inputMode="decimal" min={0} className={inputCls} value={draft[c] ?? ""} onChange={(e) => setDraft({ ...draft, [c]: e.target.value })} placeholder="—" />
                </label>
              ))}
            </div>
            {err && (
              <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
                {err}
              </p>
            )}
            <div className="flex gap-2">
              <button onClick={() => setEditing(false)} className="h-11 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm">
                Cancel
              </button>
              <button onClick={save} className="h-11 px-5 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm">
                Save budgets
              </button>
            </div>
          </Section>
        ) : (
          <Section
            title="Budget vs actual"
            right={
              <button onClick={start} className="text-[13px] font-bold text-[var(--tx-1D4ED8)]">
                {lines.length ? "Edit budgets" : "Set budgets"}
              </button>
            }
          >
            {lines.length === 0 && (
              <EmptyState
                icon={SbIcon.budget(24)}
                title="No budgets yet"
                body="A simple start: Food, Transport, Entertainment and Subscriptions. You can change them any time."
                action={
                  <button onClick={start} className="h-10 px-4 rounded-xl bg-[#2563EB] text-white font-bold text-sm">
                    Set budgets
                  </button>
                }
              />
            )}
            <ul className="list-none m-0 p-0 grid gap-3 lg:grid-cols-2">
              {lines.map((l) => (
                <li key={l.category} className="border border-[var(--bd-E2E8F0)] rounded-xl p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <b>{l.category}</b>
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-full text-white" style={{ background: TONE_BG[l.tone] }}>
                      {l.tone === "red" ? "Over budget" : l.tone === "amber" ? "Nearly used" : "On track"}
                    </span>
                  </div>
                  <Bar pct={Math.min(100, l.pct)} color={TONE_BG[l.tone]} h={8} />
                  <div className="flex justify-between text-xs text-[var(--tx-334155)]">
                    <span>
                      {fmt(l.spent)} of {fmt(l.budget)} ({l.pct}%)
                    </span>
                    <b className={l.remaining < 0 ? "text-[var(--tx-B91C1C)]" : "text-[var(--tx-15803D)]"}>{l.remaining < 0 ? `${fmt(-l.remaining)} over` : `${fmt(l.remaining)} left`}</b>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </>
  );
}
