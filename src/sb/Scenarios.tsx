import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { addMonths, goalCalc, hoursToAfford, monthMoney, monthOf, monthlyEquivalent, r2, scenario, typicalRate, typicalWeeklyHours, weekBalance } from "../lib/sb/engine";
import { weekStart } from "../lib/dates";
import { Card, Label, PageHeader, inputCls } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { Section, fmtHours, parseAmount, useMoney } from "./ui";
import { tx, bgc } from "../lib/theme";

export function SbScenarios() {
  const { sb, today, nowMinutes, studySource } = useStore();
  const fmt = useMoney();
  const baseRate = typicalRate(sb, today);
  const baseHours = typicalWeeklyHours(sb, today);
  // monthly costs: average of the last 3 full months of spending if there is any, else the setup estimate; plus active recurring bills not yet logged
  const autoCosts = useMemo(() => {
    const m = monthOf(today);
    const past = [1, 2, 3].map((i) => monthMoney(sb, addMonths(m, -i), today, nowMinutes).spent).filter((x) => x > 0);
    const spend = past.length ? past.reduce((a, b) => a + b, 0) / past.length : sb.prefs.monthlyExpenses;
    return r2(Math.max(spend, sb.recurring.reduce((a, r) => a + monthlyEquivalent(r), 0)));
  }, [sb, today, nowMinutes]);
  const [rate, setRate] = useState(String(baseRate || ""));
  const [current, setCurrent] = useState(Math.round(baseHours * 2) / 2);
  const [next, setNext] = useState(Math.round(baseHours * 2) / 2);
  const [costs, setCosts] = useState(String(autoCosts));
  const [share, setShare] = useState(50);
  const [price, setPrice] = useState("");
  const r = parseAmount(rate, 1000) ?? 0;
  const goals = sb.goals.map((g) => ({ title: g.title, remaining: goalCalc(sb, g.id, today)!.remaining })).filter((g) => g.remaining > 0);
  const res = scenario({ rate: r, currentHours: current, newHours: next, deductionPct: sb.prefs.deductionPct, monthlyCosts: parseAmount(costs) ?? 0, goalsRemaining: goals, savingShare: share / 100 });
  const bal = weekBalance(sb, weekStart(today), studySource);
  const studyRoomNew = Math.max(0, bal.totals.studyRoom + res.studyHoursChange);
  const p = parseAmount(price);
  const hours = p ? hoursToAfford(p, r, sb.prefs.deductionPct) : null;
  const weeksAtNew = p && res.surplusNew > 0 ? Math.ceil(p / ((res.surplusNew * share) / 100 / (52 / 12))) : null;
  const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
  const abs = (n: number) => Math.abs(n);

  return (
    <>
      <PageHeader eyebrow="What if I work more or less?" title="Scenario calculator" right={<AppsLink />} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.2fr] items-start">
        <Section title="Your numbers">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sc-rate">Hourly pay (gross)</Label>
              <input id="sc-rate" type="number" inputMode="decimal" min={0} step={0.01} className={inputCls} value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sc-costs">Monthly costs</Label>
              <input id="sc-costs" type="number" inputMode="decimal" min={0} className={inputCls} value={costs} onChange={(e) => setCosts(e.target.value)} />
            </div>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="flex justify-between text-sm">
              <b>Hours you work now</b>
              <span>{fmtHours(current)} / week</span>
            </span>
            <input type="range" min={0} max={50} step={0.5} value={current} onChange={(e) => setCurrent(Number(e.target.value))} className="accent-[#64748B]" aria-label="Hours you work now per week" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="flex justify-between text-sm">
              <b>What if you worked</b>
              <span className="font-extrabold text-[var(--tx-1D4ED8)]">{fmtHours(next)} / week</span>
            </span>
            <input type="range" min={0} max={50} step={0.5} value={next} onChange={(e) => setNext(Number(e.target.value))} className="accent-[#1D4ED8] h-8" aria-label="Hours per week in this scenario" />
          </label>
          <div className="flex gap-1.5 flex-wrap">
            {[-10, -5, 5, 10].map((d) => (
              <button key={d} onClick={() => setNext(Math.max(0, Math.min(50, current + d)))} className="h-9 px-3 rounded-lg border border-[var(--bd-CBD5E1)] text-xs font-bold">
                {d > 0 ? `+${d}h` : `${d}h`}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="flex justify-between text-sm">
              <b>Share of what's left over you save</b>
              <span>{share}%</span>
            </span>
            <input type="range" min={0} max={100} step={10} value={share} onChange={(e) => setShare(Number(e.target.value))} className="accent-[#16A34A]" aria-label="Share of leftover money saved" />
          </label>
          <p className="m-0 text-xs text-[var(--tx-475569)]">Starting values come from your upcoming shifts and recent spending. Change anything to explore.</p>
        </Section>

        <div className="flex flex-col gap-4">
          <Card className="p-4 flex flex-col gap-3 border-2 border-[var(--bd-BFDBFE)]">
            <h2 className="m-0 text-[15px] font-extrabold">
              {res.deltaHours === 0 ? "No change" : `${res.deltaHours < 0 ? "Working" : "Working"} ${fmtHours(abs(res.deltaHours))} ${res.deltaHours < 0 ? "less" : "more"} each week`}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["Weekly pay (gross)", `${sign(res.deltaWeekly)}${fmt(abs(res.deltaWeekly))}`, `${fmt(res.weeklyNow)} → ${fmt(res.weeklyNew)}`, res.deltaWeekly < 0 ? "#B91C1C" : "#15803D"],
                ["Monthly pay (gross)", `${sign(res.deltaMonthly)}${fmt(abs(res.deltaMonthly))}`, `${fmt(res.monthlyNow)} → ${fmt(res.monthlyNew)}`, res.deltaMonthly < 0 ? "#B91C1C" : "#15803D"],
                ["Time for other things", `${sign(res.studyHoursChange)}${fmtHours(abs(res.studyHoursChange))}`, `per week`, res.studyHoursChange >= 0 ? "#15803D" : "#B91C1C"],
                ["Free for study", fmtHours(studyRoomNew), `this week, after work and classes (target ${fmtHours(sb.prefs.weeklyStudyTarget)})`, studyRoomNew >= sb.prefs.weeklyStudyTarget ? "#15803D" : "#B45309"],
              ].map(([l, v, s, c]) => (
                <div key={l} className="bg-[var(--bg-F8FAFC)] rounded-xl p-3">
                  <div className="text-[11px] font-extrabold text-[var(--tx-475569)] uppercase tracking-wide">{l}</div>
                  <div className="text-xl font-extrabold" style={{ color: tx(c) }}>
                    {v}
                  </div>
                  <div className="text-[11px] text-[var(--tx-475569)]">{s}</div>
                </div>
              ))}
            </div>
            <div className="text-sm flex flex-col gap-1">
              <span>
                Left each month after costs{sb.prefs.deductionPct ? ` and your ${sb.prefs.deductionPct}% deduction estimate` : ""}: <b>{fmt(res.surplusNow)}</b> now → <b className={res.surplusNew < 0 ? "text-[var(--tx-B91C1C)]" : ""}>{fmt(res.surplusNew)}</b>
              </span>
              {res.surplusNew < 0 && <span className="text-[var(--tx-B91C1C)] text-xs font-semibold">At these hours you'd spend more than you earn each month.</span>}
            </div>
            <p className="m-0 text-[11px] text-[var(--tx-475569)]">Forecasts only, based on gross pay at this rate. Real pay depends on your actual shifts, tax and deductions.</p>
          </Card>

          {goals.length > 0 && (
            <Section title="Savings goals">
              {res.goals.map((g) => (
                <div key={g.title} className="flex justify-between gap-2 text-sm">
                  <b className="truncate">{g.title}</b>
                  <span className="shrink-0">
                    {g.monthsNow === null ? "not reachable" : `${g.monthsNow} mo`} →{" "}
                    <b className={g.monthsNew === null || (g.monthsNow !== null && g.monthsNew > g.monthsNow) ? "text-[var(--tx-B91C1C)]" : "text-[var(--tx-15803D)]"}>{g.monthsNew === null ? "not reachable" : `${g.monthsNew} months`}</b>
                  </span>
                </div>
              ))}
              <p className="m-0 text-xs text-[var(--tx-475569)]">Months to reach each goal if you save {share}% of what's left every month.</p>
            </Section>
          )}

          <Section title="Can I afford it?">
            <div className="flex gap-2 items-center">
              <input aria-label="Price" type="number" inputMode="decimal" min={0} className={inputCls} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price, e.g. 650" />
            </div>
            {p ? (
              <span className="text-sm">
                That's <b>{hours === null ? "—" : fmtHours(hours)}</b> of work{sb.prefs.deductionPct ? " after your deduction estimate" : " (before tax)"}
                {weeksAtNew ? (
                  <>
                    , or about <b>{weeksAtNew} weeks</b> of saving at {fmtHours(next)} a week.
                  </>
                ) : (
                  ". At these hours there's nothing left over to save towards it."
                )}
              </span>
            ) : (
              <span className="text-xs text-[var(--tx-475569)]">Type a price to see how many hours of work it costs.</span>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
