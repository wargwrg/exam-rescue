import { useState } from "react";
import { useStore } from "../lib/store";
import { addDays, dayNum, dayShort, fmtShort, weekStart } from "../lib/dates";
import { calcShift, isWorked, monthEnd, monthOf, monthStart, shiftTotals } from "../lib/sb/engine";
import { Card, Icon, PageHeader } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { ShiftSheet, JobSheet } from "./Sheets";
import { Section, Stat, fmtHours, useMoney } from "./ui";
import { Hero, Num } from "../components/fx";
import { SbIcon } from "./SbShell";

export function SbWork() {
  const { sb, today, nowMinutes, updateSb } = useStore();
  const fmt = useMoney();
  const [offset, setOffset] = useState(0);
  const [edit, setEdit] = useState<{ id?: string; date?: string } | null>(null);
  const [jobEdit, setJobEdit] = useState<string | null | undefined>(undefined);
  const ws = addDays(weekStart(today), offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const week = shiftTotals(sb, ws, addDays(ws, 6));
  const m = monthOf(today);
  const month = shiftTotals(sb, monthStart(m), monthEnd(m));
  const monthWorked = shiftTotals(sb, monthStart(m), monthEnd(m), (s) => isWorked(sb, s, today, nowMinutes));
  const nextMonth = monthOf(addDays(monthEnd(m), 1));
  const nm = shiftTotals(sb, monthStart(nextMonth), monthEnd(nextMonth));
  const byJob = sb.jobs.map((j) => ({ j, t: shiftTotals(sb, ws, addDays(ws, 6), (s) => s.jobId === j.id) }));

  return (
    <>
      <PageHeader
        eyebrow="Shifts, hours and earnings"
        title="Work schedule"
        right={
          <div className="flex items-center gap-1">
            <button onClick={() => setEdit({})} className="h-11 px-3.5 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm flex items-center gap-1.5">
              {Icon.plus(18)} Shift
            </button>
            <AppsLink />
          </div>
        }
      />
      <div className="flex flex-col gap-4">
        <Hero
          kicker="Work this week"
          value={fmtHours(week.paidHours)}
          sub={`${fmt(week.gross)} gross · ${week.shifts} shift${week.shifts === 1 ? "" : "s"}`}
          ring={month.gross > 0 ? { pct: (monthWorked.gross / month.gross) * 100, label: "Share of this month's pay already worked", caption: "month worked" } : undefined}
          icon={SbIcon.work(30)}
          stats={[
            { label: "This month", value: fmtHours(month.paidHours) },
            { label: "Worked so far", value: <Num value={monthWorked.gross} format={fmt} /> },
            { label: "Expected", value: fmt(month.gross) },
            { label: "Next month", value: fmt(nm.gross) },
          ]}
        />

        <div className="flex items-center justify-between">
          <button aria-label="Previous week" onClick={() => setOffset(offset - 1)} className="w-11 h-11 flex items-center justify-center">
            {Icon.back(20)}
          </button>
          <span className="font-extrabold text-[15px]">
            Week of {fmtShort(ws)}
            {offset !== 0 && (
              <button onClick={() => setOffset(0)} className="ml-2 text-xs font-bold text-[var(--tx-1D4ED8)]">
                This week
              </button>
            )}
          </span>
          <button aria-label="Next week" onClick={() => setOffset(offset + 1)} className="w-11 h-11 flex items-center justify-center">
            {Icon.chevron(20)}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-7 gap-2">
          {days.map((d) => {
            const list = sb.shifts.filter((s) => s.date === d).sort((a, b) => a.start.localeCompare(b.start));
            return (
              <Card key={d} className={`p-2.5 flex flex-col gap-1.5 lg:min-h-[150px] ${d === today ? "border-2 border-[#1D4ED8]" : ""}`}>
                <div className="flex justify-between items-center">
                  <span className={`text-xs font-extrabold ${d === today ? "text-[var(--tx-1D4ED8)]" : ""}`}>
                    {dayShort(d)} {dayNum(d)}
                  </span>
                  <button aria-label={`Add shift on ${dayShort(d)} ${dayNum(d)}`} onClick={() => setEdit({ date: d })} className="w-8 h-8 flex items-center justify-center text-[var(--tx-475569)]">
                    {Icon.plus(16)}
                  </button>
                </div>
                {list.map((s) => {
                  const job = sb.jobs.find((j) => j.id === s.jobId);
                  const c = calcShift(sb, s);
                  const worked = isWorked(sb, s, today, nowMinutes);
                  return (
                    <button key={s.id} onClick={() => setEdit({ id: s.id })} className={`text-left rounded-lg px-2 py-1.5 border-l-4 bg-[var(--bg-F8FAFC)] ${s.status === "cancelled" ? "opacity-50 line-through" : ""}`} style={{ borderColor: job?.color ?? "#1D4ED8" }}>
                      <span className="block text-xs font-bold">
                        {s.start}–{s.end}
                        {c.overnight ? " (+1)" : ""}
                      </span>
                      <span className="block text-[11px] text-[var(--tx-475569)] truncate">{job?.name}</span>
                      <span className="block text-[11px]">
                        {fmtHours(c.paidH)} · <b>{fmt(c.gross)}</b>
                        {worked && s.status !== "cancelled" && <span className="text-[var(--tx-15803D)]"> ✓</span>}
                      </span>
                    </button>
                  );
                })}
                {!list.length && <span className="text-[11px] text-[var(--tx-94A3B8)] hidden lg:block">No shifts</span>}
              </Card>
            );
          })}
        </div>
        <p className="m-0 text-xs text-[var(--tx-475569)]">✓ = worked (marked as worked, or its end time has passed). All pay is a gross estimate before tax or deductions.</p>

        <Section
          title="Jobs"
          right={
            <button onClick={() => setJobEdit(null)} className="text-[13px] font-bold text-[var(--tx-1D4ED8)]">
              + Add job
            </button>
          }
        >
          {byJob.length === 0 && <p className="m-0 text-sm text-[var(--tx-475569)]">Add a job to start planning shifts.</p>}
          {byJob.map(({ j, t }) => (
            <button key={j.id} onClick={() => setJobEdit(j.id)} className="flex items-center gap-3 text-left text-sm border border-[var(--bd-E2E8F0)] rounded-xl px-3 py-2.5">
              <span className="w-3 h-3 rounded-full" style={{ background: j.color }} />
              <span className="flex-1 min-w-0">
                <b>{j.name}</b>
                {!j.active && <span className="text-[var(--tx-64748B)]"> (not active)</span>}
                <span className="block text-xs text-[var(--tx-475569)]">
                  {fmt(j.rate)}/hour · this week {fmtHours(t.paidHours)} · {fmt(t.gross)}
                </span>
              </span>
              {Icon.edit(16)}
            </button>
          ))}
          {sb.shifts.some((s) => s.date < today && s.status === "scheduled") && (
            <button
              onClick={() =>
                updateSb((d) => {
                  for (const s of d.shifts) if (s.date < today && s.status === "scheduled") s.status = "completed";
                })
              }
              className="self-start text-[13px] font-bold text-[var(--tx-1D4ED8)] min-h-9"
            >
              Mark all past shifts as worked
            </button>
          )}
        </Section>
      </div>
      <ShiftSheet open={!!edit} onClose={() => setEdit(null)} editId={edit?.id ?? null} defaultDate={edit?.date} />
      <JobSheet open={jobEdit !== undefined} onClose={() => setJobEdit(undefined)} editId={jobEdit ?? null} />
    </>
  );
}
