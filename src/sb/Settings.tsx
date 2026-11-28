import { useState } from "react";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { emptySb, type SbData } from "../lib/sb/types";
import { calcShift } from "../lib/sb/engine";
import { Card, Icon, Label, PageHeader, Stepper, Toggle, inputCls } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { askConfirm } from "../components/Confirm";
import { JobSheet } from "./Sheets";
import { CURRENCIES } from "./Setup";
import { parseAmount, selectCls, useMoney } from "./ui";
import { AppearanceRow } from "../components/fx";
import { InstallApp } from "../components/InstallApp";

function toCsv(sb: SbData) {
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows: unknown[][] = [["Type", "Date", "Description", "Category / job", "Amount", "Hours", "Notes"]];
  for (const s of sb.shifts) {
    const c = calcShift(sb, s);
    rows.push(["Shift", s.date, `${s.start}-${s.end} (${s.status})`, sb.jobs.find((j) => j.id === s.jobId)?.name, c.gross, c.paidH, s.notes]);
  }
  for (const p of sb.payments) rows.push(["Pay received", p.date, p.note, sb.jobs.find((j) => j.id === p.jobId)?.name ?? "Other", p.amount, "", ""]);
  for (const e of sb.expenses) rows.push(["Expense", e.date, e.description, e.category, e.amount, "", e.notes]);
  for (const c of sb.contributions) rows.push(["Saved", c.date, sb.goals.find((g) => g.id === c.goalId)?.title, "Savings", c.amount, "", c.note]);
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}

export function SbSettings() {
  const { sb, updateSb, today } = useStore();
  const fmt = useMoney();
  const [job, setJob] = useState<string | null | undefined>(undefined);
  const [monthly, setMonthly] = useState(String(sb.prefs.monthlyExpenses));
  const set = (patch: Partial<SbData["prefs"]>) => updateSb((d) => void Object.assign(d.prefs, patch));

  const exportCsv = () => {
    const blob = new Blob([toCsv(sb)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `student-balance-${today}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader title="Settings" right={<AppsLink />} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        <div className="ui-card rounded-2xl border border-[var(--bd-E2E8F0)] bg-[var(--bg-FFFFFF)] p-4 lg:col-span-2">
          <AppearanceRow />
        </div>
        <InstallApp className="lg:col-span-2" />
        
        <Card className="p-4 flex flex-col gap-3.5">
          <h2 className="m-0 text-[19px] font-extrabold tracking-tight">Money</h2>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="st-cur">Currency</Label>
            <select id="st-cur" className={selectCls} value={sb.prefs.currency} onChange={(e) => set({ currency: e.target.value })}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="st-monthly">Usual monthly spending (used until you've logged a few months)</Label>
            <input
              id="st-monthly"
              type="number"
              inputMode="decimal"
              min={0}
              className={inputCls}
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
              onBlur={() => {
                const v = parseAmount(monthly);
                if (v !== null) set({ monthlyExpenses: v });
                else setMonthly(String(sb.prefs.monthlyExpenses));
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">
              <b>Deduction estimate</b>
              <span className="block text-xs text-[var(--tx-475569)]">Your own guess at tax and other deductions, used only for “take-home” estimates. Leave at 0% to see gross pay only.</span>
            </span>
            <Stepper label="deduction percent" value={sb.prefs.deductionPct} step={1} max={60} suffix="%" onChange={(v) => set({ deductionPct: v })} />
          </div>
        </Card>

        <Card className="p-4 flex flex-col gap-3.5">
          <h2 className="m-0 text-[19px] font-extrabold tracking-tight">Time</h2>
          {(
            [
              ["Study target per week", "weeklyStudyTarget", 1, 0, 80],
              ["Typical work hours per week", "typicalWorkHours", 1, 0, 60],
              ["Sleep per night", "sleepHours", 0.5, 4, 12],
              ["Personal time per day", "personalHours", 0.5, 0, 12],
            ] as const
          ).map(([label, key, step, min, max]) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{label}</span>
              <Stepper label={label} value={sb.prefs[key]} step={step} min={min} max={max} onChange={(v) => set({ [key]: v })} />
            </div>
          ))}
          <div className="flex items-start justify-between gap-3 border-t border-[var(--bd-E2E8F0)] pt-3">
            <span className="text-sm">
              <b>Plan study around my shifts</b>
              <span className="block text-xs text-[var(--tx-475569)]">Exam Rescue and Coursework Command won't plan more study on a day than fits after shifts and classes (daily totals, not exact times).</span>
            </span>
            <Toggle on={sb.prefs.syncStudyPlans} onChange={(v) => set({ syncStudyPlans: v })} label="Plan study around my shifts" />
          </div>
        </Card>

        <Card className="p-4 flex flex-col gap-2.5">
          <div className="flex justify-between items-center">
            <h2 className="m-0 text-[19px] font-extrabold tracking-tight">Jobs and pay rates</h2>
            <button onClick={() => setJob(null)} className="text-[13px] font-bold text-[var(--tx-1D4ED8)]">
              + Add job
            </button>
          </div>
          {sb.jobs.length === 0 && <p className="m-0 text-sm text-[var(--tx-475569)]">No jobs yet.</p>}
          {sb.jobs.map((j) => (
            <button key={j.id} onClick={() => setJob(j.id)} className="flex items-center gap-3 text-left text-sm border border-[var(--bd-E2E8F0)] rounded-xl px-3 py-2.5">
              <span className="w-3 h-3 rounded-full" style={{ background: j.color }} />
              <span className="flex-1">
                <b>{j.name}</b> · {fmt(j.rate)}/hour{j.active ? "" : " · not active"}
              </span>
              {Icon.edit(16)}
            </button>
          ))}
        </Card>

        <Card className="p-4 flex flex-col gap-2.5">
          <h2 className="m-0 text-[19px] font-extrabold tracking-tight">Account & data</h2>
          <p className="m-0 text-xs text-[var(--tx-475569)]">Student Balance only stores what you type in. It never asks for bank details or connects to your bank.</p>
          <a href="#/hub" className="h-10 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm flex items-center no-underline text-[var(--tx-0F172A)] self-start">
            Account, billing and other tools
          </a>
          <button onClick={exportCsv} className="h-10 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm self-start">
            Export to CSV
          </button>
          <button
            onClick={async () => {
              if (!(await askConfirm("Delete all Student Balance data (shifts, money, goals)? Your other tools aren't affected. This can't be undone.", "Delete everything"))) return;
              updateSb(() => emptySb());
              go("sb");
            }}
            className="h-10 px-4 rounded-xl border border-[var(--bd-FECACA)] text-[var(--tx-B91C1C)] font-bold text-sm self-start"
          >
            Clear all Student Balance data
          </button>
        </Card>
      </div>
      <JobSheet open={job !== undefined} onClose={() => setJob(undefined)} editId={job ?? null} />
    </>
  );
}
