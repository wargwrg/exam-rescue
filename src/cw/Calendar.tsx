import { useState } from "react";
import { useStore } from "../lib/store";
import { addDays, dayNum, dayShort, fmtLong, parseISO, toISO, weekStart } from "../lib/dates";
import type { ISODate } from "../lib/types";
import { Card, Dot, Icon, PageHeader, Segmented } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { LabelBadge, useSubjectColor, fmtDur } from "./ui";

type View = "month" | "week" | "day";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const REVISION = "#475569"; // slate, so it never looks like a subject colour

export function CwCalendar() {
  const { cwPlan, plan, data, today, sharing } = useStore();
  const color = useSubjectColor();
  const [view, setView] = useState<View>(() => (window.innerWidth < 640 ? "week" : "month"));
  const [cursor, setCursor] = useState<ISODate>(today);
  const [sel, setSel] = useState<ISODate>(today);

  const sessionsOn = (d: ISODate) => cwPlan.sessions.filter((s) => s.date === d);
  const dueOn = (d: ISODate) => cwPlan.assignments.filter((m) => m.assignment.status !== "archived" && m.assignment.dueDate === d);
  const revisionOn = (d: ISODate) => (sharing ? plan.sessions.filter((s) => s.date === d) : []);
  const examsOn = (d: ISODate) => data.subjects.filter((s) => s.examDate === d);
  const targetsOn = (d: ISODate) => [...cwPlan.tasks.values()].filter((t) => t.task.targetDate === d && !t.task.done && cwPlan.byId.get(t.assignmentId)?.active);

  const [y, mo] = cursor.split("-").map(Number);
  const monthStart = toISO(new Date(Date.UTC(y, mo - 1, 1)));
  const gridStart = weekStart(monthStart);
  const monthDays = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart(cursor), i));

  const shift = (dir: 1 | -1) => {
    if (view === "month") setCursor(toISO(new Date(Date.UTC(y, mo - 1 + dir, 1))));
    else if (view === "week") setCursor(addDays(cursor, 7 * dir));
    else {
      const d = addDays(sel, dir);
      setSel(d);
      setCursor(d);
    }
  };
  const title =
    view === "month" ? `${MONTHS[mo - 1]} ${y}` : view === "week" ? `Week of ${dayNum(weekDays[0])} ${MONTHS[new Date(parseISO(weekDays[0])).getUTCMonth()].slice(0, 3)}` : fmtLong(sel);
  const pick = (d: ISODate) => {
    setSel(d);
    if (view === "month" && d.slice(0, 7) !== cursor.slice(0, 7)) setCursor(d);
  };

  return (
    <>
      <PageHeader eyebrow="Deadlines, work sessions and milestones" title="Calendar" right={<AppsLink />} />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="w-full sm:w-[280px]">
            <Segmented<View> label="Calendar view" value={view} onChange={setView} options={[{ value: "month", label: "Month" }, { value: "week", label: "Week" }, { value: "day", label: "Day" }]} />
          </div>
          <div className="flex items-center gap-1">
            <button aria-label="Previous" onClick={() => shift(-1)} className="w-11 h-11 flex items-center justify-center">
              {Icon.back(20)}
            </button>
            <span className="font-extrabold text-[15px] min-w-[150px] text-center">{title}</span>
            <button aria-label="Next" onClick={() => shift(1)} className="w-11 h-11 flex items-center justify-center">
              {Icon.chevron(20)}
            </button>
            <button
              onClick={() => {
                setCursor(today);
                setSel(today);
              }}
              className="h-9 px-3 rounded-lg border border-[var(--bd-CBD5E1)] text-sm font-semibold"
            >
              Today
            </button>
          </div>
        </div>
        <Legend sharing={sharing} />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] items-start">
          {view === "month" && (
            <Card className="p-2 lg:p-3">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[var(--tx-64748B)] mb-1">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
              <div role="grid" aria-label={title} className="grid grid-cols-7 gap-1">
                {monthDays.map((d) => {
                  const inMonth = d.slice(0, 7) === monthStart.slice(0, 7);
                  const ss = sessionsOn(d);
                  const due = dueOn(d);
                  const rev = revisionOn(d);
                  const ex = examsOn(d);
                  const on = d === sel;
                  return (
                    <button
                      key={d}
                      role="gridcell"
                      aria-selected={on}
                      aria-label={`${fmtLong(d)}: ${due.length} deadlines, ${fmtDur(ss.reduce((a, s) => a + s.hours, 0))} coursework`}
                      onClick={() => pick(d)}
                      className={`min-h-[64px] lg:min-h-[84px] rounded-lg p-1 flex flex-col gap-0.5 text-left border ${on ? "border-2 border-[var(--bd-1D4ED8)] bg-[var(--bg-EFF6FF)]" : due.length ? "border-[var(--bd-FECACA)] bg-[var(--bg-FEF2F2)]" : "border-[var(--bd-E2E8F0)] bg-[var(--bg-FFFFFF)]"} ${inMonth ? "" : "opacity-40"}`}
                    >
                      <span className={`text-xs font-extrabold ${d === today ? "text-white bg-[var(--bg-1D4ED8)] rounded-full w-5 h-5 flex items-center justify-center" : ""}`}>{dayNum(d)}</span>
                      {due.slice(0, 2).map((m) => (
                        <span key={m.assignment.id} className="hidden lg:block text-[10px] leading-tight font-bold text-[var(--tx-B91C1C)] truncate">
                          ⚑ {m.assignment.title}
                        </span>
                      ))}
                      {ex.map((s) => (
                        <span key={s.id} className="hidden lg:block text-[10px] leading-tight font-bold truncate" style={{ color: REVISION }}>
                          Exam: {s.name}
                        </span>
                      ))}
                      <span className="flex flex-wrap gap-0.5 mt-auto">
                        {due.length > 0 && <span className="lg:hidden w-1.5 h-1.5 rounded-full bg-[#DC2626]" />}
                        {ss.slice(0, 4).map((s) => (
                          <span key={s.key} className="w-1.5 h-1.5 rounded-full" style={{ background: color(cwPlan.byId.get(s.assignmentId)?.assignment.subject ?? "") }} />
                        ))}
                        {rev.length > 0 && <span className="w-1.5 h-1.5 rounded-sm" style={{ background: REVISION }} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          {view === "week" && (
            <div className="grid gap-2 lg:grid-cols-7">
              {weekDays.map((d) => (
                <button key={d} onClick={() => pick(d)} className={`text-left rounded-xl border p-2.5 flex flex-col gap-1.5 min-h-[72px] ${d === sel ? "border-2 border-[var(--bd-1D4ED8)] bg-[var(--bg-EFF6FF)]" : "border-[var(--bd-E2E8F0)] bg-[var(--bg-FFFFFF)]"} ${d < today ? "opacity-60" : ""}`}>
                  <span className="text-xs font-extrabold flex justify-between">
                    <span className={d === today ? "text-[var(--tx-1D4ED8)]" : ""}>
                      {dayShort(d)} {dayNum(d)}
                    </span>
                    <span className="text-[var(--tx-475569)] font-semibold">{fmtDur(sessionsOn(d).reduce((a, s) => a + s.hours, 0))}</span>
                  </span>
                  <DayItems d={d} compact />
                </button>
              ))}
            </div>
          )}

          {(
            <Card className={`p-4 flex flex-col gap-2.5 ${view === "week" ? "lg:col-span-2" : ""}`}>
              <h2 className="m-0 text-[19px] font-extrabold tracking-tight">{fmtLong(sel)}</h2>
              <DayItems d={sel} />
            </Card>
          )}
        </div>
      </div>
    </>
  );

  function DayItems({ d, compact = false }: { d: ISODate; compact?: boolean }) {
    const ss = sessionsOn(d);
    const due = dueOn(d);
    const rev = revisionOn(d);
    const ex = examsOn(d);
    const targets = targetsOn(d);
    const empty = !ss.length && !due.length && !rev.length && !ex.length && !targets.length;
    if (empty) return <span className="text-xs text-[var(--tx-64748B)]">{compact ? "Free" : d < today ? "This day has passed. Plans always start from today." : "Nothing planned."}</span>;
    return (
      <ul className="list-none m-0 p-0 flex flex-col gap-1.5">
        {due.map((m) => (
          <li key={"d" + m.assignment.id}>
            <a href={`#/cc/a/${m.assignment.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 rounded-lg bg-[var(--bg-FEE2E2)] text-[var(--tx-7F1D1D)] px-2 py-1.5 text-xs font-bold no-underline">
              {Icon.flag(13)} <span className="truncate">Due {m.assignment.dueTime}: {m.assignment.title}</span>
              {!compact && <span className="ml-auto"><LabelBadge label={m.label} /></span>}
            </a>
          </li>
        ))}
        {ex.map((s) => (
          <li key={"e" + s.id} className="rounded-lg px-2 py-1.5 text-xs font-bold text-white" style={{ background: REVISION }}>
            Exam: {s.name}
          </li>
        ))}
        {targets.map((t) => (
          <li key={"t" + t.task.id} className="rounded-lg border border-[var(--bd-FDE68A)] bg-[var(--bg-FFFBEB)] px-2 py-1.5 text-xs text-[var(--tx-78350F)]">
            <b>Target:</b> {t.task.name}
          </li>
        ))}
        {ss.map((s) => {
          const m = cwPlan.byId.get(s.assignmentId)!;
          const t = cwPlan.tasks.get(s.taskId)?.task;
          return (
            <li key={s.key}>
              <a href={`#/cc/a/${s.assignmentId}`} onClick={(e) => e.stopPropagation()} className="flex items-start gap-2 rounded-lg bg-[var(--bg-EFF6FF)] px-2 py-1.5 no-underline text-[var(--tx-0F172A)]">
                <span className="mt-1">
                  <Dot color={color(m.assignment.subject)} />
                </span>
                <span className="min-w-0 flex flex-col">
                  <span className="text-xs font-bold truncate">{t?.name ?? "Work on this assignment"}</span>
                  <span className="text-[11px] text-[var(--tx-475569)] truncate">
                    {fmtDur(s.hours)} · {m.assignment.title}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
        {rev.length > 0 && (
          <li className="rounded-lg px-2 py-1.5 text-xs border" style={{ borderColor: REVISION + "55", background: REVISION + "10" }}>
            <span className="font-bold" style={{ color: REVISION }}>
              Revision · {fmtDur(rev.length * plan.sessionLen)}
            </span>
            {!compact && (
              <span className="block text-[11px] text-[var(--tx-475569)]">
                {Array.from(new Set(rev.map((x) => (x.kind === "revision" ? data.topics.find((t) => t.id === x.topicId)?.name : x.kind === "pastpaper" ? "Past paper" : "Review")).filter(Boolean))).join(", ")}
              </span>
            )}
          </li>
        )}
      </ul>
    );
  }
}

function Legend({ sharing }: { sharing: boolean }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--tx-475569)]">
      <span className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626]" /> Deadline
      </span>
      <span className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-sm bg-[var(--bg-1D4ED8)]" /> Coursework session
      </span>
      <span className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" /> Your target date
      </span>
      {sharing && (
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: REVISION }} /> Exam Rescue revision
        </span>
      )}
    </div>
  );
}
