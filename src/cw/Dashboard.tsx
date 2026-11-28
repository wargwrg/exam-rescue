import { useState } from "react";
import { useStore } from "../lib/store";
import { addDays, dayShort, fmtLong, fmtShort, weekStart } from "../lib/dates";
import { Bar, Card, Dot, Icon } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { ShiftNotice } from "../components/ShiftNotice";
import { CwLogSheet, type CwLogPreset } from "./LogSheet";
import { AssignmentSheet } from "./AssignmentForm";
import { LabelBadge, Warning, countdown, countdownTone, dueText, useSubjectColor, fmtDur } from "./ui";
import { tx, bgc } from "../lib/theme";
import { Num, SubjectBadge } from "../components/fx";

export function CwDashboard() {
  const { cw, cwPlan, today, sharing, crunch, plan } = useStore();
  const [log, setLog] = useState<CwLogPreset | null>(null);
  const [adding, setAdding] = useState(false);
  const [allWarnings, setAllWarnings] = useState(false);
  const color = useSubjectColor();
  const t = cwPlan.totals;
  const byId = cwPlan.byId;

  const todays = cwPlan.sessions.filter((s) => s.date === today);
  const doneToday = cw.logs.filter((l) => l.date === today);
  const dueToday = cwPlan.assignments.filter((m) => m.active && m.assignment.dueDate === today);
  // next 7 days: coursework, revision (Exam Rescue's final plan) and free time
  const week = cwPlan.days.slice(0, 7).map((d) => {
    const erDay = sharing ? plan.days.find((x) => x.date === d.date) : undefined;
    const revision = sharing ? plan.sessions.filter((s) => s.date === d.date).length * plan.sessionLen : 0;
    const free = erDay ? Math.max(0, erDay.capacity - revision) : Math.max(0, d.available - d.scheduled);
    return { ...d, revision, free };
  });
  const maxDay = Math.max(1, ...week.map((d) => d.scheduled + d.revision + d.free));
  const upcoming = cwPlan.assignments.filter((m) => m.active).sort((a, b) => (a.hoursLeft ?? 0) - (b.hoursLeft ?? 0));
  const tracked = cwPlan.assignments.filter((m) => m.assignment.status !== "archived" && m.assignment.title.trim());
  const subjects = new Map<string, { done: number; total: number }>();
  for (const m of tracked) {
    const k = m.assignment.subject || "General";
    const s = subjects.get(k) ?? { done: 0, total: 0 };
    const total = Math.max(m.totalHours, m.remaining, 0.5);
    s.total += total;
    s.done += (m.pctHours / 100) * total;
    subjects.set(k, s);
  }
  const tasksAll = tracked.reduce((a, m) => a + m.tasksTotal, 0);
  const tasksDone = tracked.reduce((a, m) => a + m.tasksDone, 0);
  const warnings = allWarnings ? cwPlan.warnings : cwPlan.warnings.slice(0, 4);
  const next = cwPlan.nextDeadline;
  const hour = new Date().getHours();

  if (!cw.assignments.length)
    return (
      <>
        <Header />
        <Card className="p-6 flex flex-col gap-3 items-start">
          <h2 className="m-0 text-lg font-extrabold">No assignments yet</h2>
          <p className="m-0 text-sm text-[var(--tx-475569)]">Add one and you'll get a step-by-step plan in seconds.</p>
          <button onClick={() => setAdding(true)} className="h-11 px-4 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm flex items-center gap-1.5">
            {Icon.plus(18)} Add assignment
          </button>
        </Card>
        <AssignmentSheet open={adding} onClose={() => setAdding(false)} />
      </>
    );

  return (
    <>
      <Header />
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { l: "ACTIVE", v: t.active, s: "assignments", c: "#1E3A8A" },
            { l: "COMPLETED", v: t.completed, s: "submitted", c: "#15803D" },
            { l: "DUE THIS WEEK", v: t.dueThisWeek, s: `by Sun ${fmtShort(addDays(weekStart(today), 6))}`, c: "#B45309" },
            { l: "OVERDUE", v: t.overdue, s: t.overdue ? "needs action" : "none, nice", c: t.overdue ? "#B91C1C" : "#15803D" },
          ].map((k) => (
            <Card key={k.l} className="p-3.5 lg:p-4 flex flex-col gap-0.5">
              <span className="text-[11px] font-extrabold text-[var(--tx-475569)] tracking-wide">{k.l}</span>
              <span className="text-[26px] font-extrabold tabular-nums" style={{ color: tx(k.c) }}>
                <Num value={k.v} />
              </span>
              <span className="text-xs text-[var(--tx-475569)]">{k.s}</span>
            </Card>
          ))}
        </div>

        <ShiftNotice />
        {warnings.length > 0 && (
          <section aria-label="Alerts" className="flex flex-col gap-2">
            {warnings.map((w, i) => (
              <Warning key={i} level={w.level} href={w.assignmentId ? `#/cc/a/${w.assignmentId}` : undefined}>
                {w.text}
              </Warning>
            ))}
            {cwPlan.warnings.length > 4 && (
              <button onClick={() => setAllWarnings(!allWarnings)} className="self-start text-sm font-semibold text-[var(--tx-1D4ED8)] min-h-11">
                {allWarnings ? "Show fewer" : `Show all ${cwPlan.warnings.length} alerts`}
              </button>
            )}
          </section>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr] items-start">
          <div className="flex flex-col gap-4">
            <section className="flex flex-col gap-2" aria-labelledby="today-h">
              <div className="flex justify-between items-baseline">
                <h2 id="today-h" className="m-0 text-[17px] font-extrabold">Today's tasks</h2>
                <span className="text-[13px] text-[var(--tx-475569)] font-semibold">
                  {fmtDur(todays.reduce((a, s) => a + s.hours, 0))} planned{doneToday.length ? ` · ${fmtDur(doneToday.reduce((a, l) => a + l.hours, 0))} done` : ""}
                </span>
              </div>
              <ul className="stagger list-none m-0 p-0 flex flex-col gap-2">
                {dueToday.map((m) => (
                  <li key={m.assignment.id} className="bg-[var(--bg-FEF2F2)] border border-[var(--bd-FECACA)] rounded-2xl px-3.5 py-3 text-sm font-bold text-[var(--tx-7F1D1D)] flex items-center gap-2">
                    {Icon.flag()} {m.assignment.title} is due today at {m.assignment.dueTime}
                  </li>
                ))}
                {doneToday.map((l) => {
                  const m = byId.get(l.assignmentId);
                  const task = m?.assignment.tasks.find((x) => x.id === l.taskId);
                  return (
                    <li key={l.id} className="done-fade opacity-65 bg-[var(--bg-FFFFFF)] border border-[var(--bd-E2E8F0)] rounded-2xl px-3.5 py-3 flex items-center gap-3">
                      {m && <SubjectBadge name={m.assignment.subject || "General"} color={color(m.assignment.subject)} size={40} />}
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-xs font-semibold text-[var(--tx-475569)] truncate">
                          {m?.assignment.title} · {fmtDur(l.hours)}
                        </span>
                        <span className="text-[15px] font-bold truncate">{task?.name ?? "Work logged"}</span>
                      </div>
                      <span className="flex items-center gap-1.5 text-[var(--tx-15803D)] font-bold text-[13px]">
                        <span className="tick-in flex h-6 w-6 items-center justify-center rounded-full bg-[#16A34A] text-white">{Icon.check(13)}</span>
                        Done
                      </span>
                    </li>
                  );
                })}
                {todays.map((s, i) => {
                  const m = byId.get(s.assignmentId)!;
                  const task = cwPlan.tasks.get(s.taskId)?.task;
                  return (
                    <li key={s.key} className={`bg-[var(--bg-FFFFFF)] rounded-2xl px-3.5 py-3 flex items-center gap-3 ${i === 0 ? "border-2 border-[var(--accent)]" : "border border-[var(--bd-E2E8F0)]"}`}>
                      <SubjectBadge name={m.assignment.subject || "General"} color={color(m.assignment.subject)} size={40} />
                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--tx-475569)] min-w-0">
                          <span className="truncate">
                            {m.assignment.title} · {fmtDur(s.hours)}
                          </span>
                        </span>
                        <a href={`#/cc/a/${m.assignment.id}`} className="text-base font-bold text-[var(--tx-0F172A)] no-underline truncate">
                          {task?.name ?? "Work on this assignment"}
                        </a>
                        <span>
                          <LabelBadge label={m.label} />
                        </span>
                      </div>
                      <button
                        onClick={() => setLog({ assignmentId: s.assignmentId, taskId: s.taskId.endsWith(":work") ? null : s.taskId, hours: s.hours, sessionKey: s.key })}
                        className={`h-10 px-4 rounded-[10px] font-bold text-sm ${i === 0 ? "bg-[#1D4ED8] text-white" : "border border-[var(--bd-CBD5E1)] text-[var(--tx-0F172A)]"}`}
                      >
                        Done
                      </button>
                    </li>
                  );
                })}
              </ul>
              {todays.length === 0 && doneToday.length === 0 && (
                <Card className="p-4 text-sm text-[var(--tx-475569)]">
                  {t.remaining === 0 ? "Nothing left to plan. Everything is done or submitted." : sharing && plan.sessions.some((x) => x.date === today) ? "No coursework today: today's study time is going to your exam revision." : "No coursework planned today. Enjoy the break, or log extra work below."}
                </Card>
              )}
              <button onClick={() => setLog({})} className="self-start text-sm font-semibold text-[var(--tx-1D4ED8)] min-h-11">
                + Log other work
              </button>
            </section>

            <Card className="p-4 flex flex-col gap-3">
              <div className="flex justify-between items-baseline">
                <h2 className="m-0 text-[15px] font-extrabold">Next 7 days</h2>
                <span className="flex gap-3 text-[11px] text-[var(--tx-475569)]">
                  <span className="flex items-center gap-1">
                    <Dot color="#1D4ED8" /> Coursework
                  </span>
                  {sharing && (
                    <span className="flex items-center gap-1">
                      <Dot color="#475569" /> Revision
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Dot color={bgc("#E2E8F0")} /> Free
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-7 gap-2 items-end h-[132px]" role="img" aria-label={`Coursework planned over the next 7 days: ${week.map((d) => `${dayShort(d.date)} ${fmtDur(d.scheduled)}`).join(", ")}`}>
                {week.map((d) => {
                  const free = d.free;
                  const scale = (h: number) => `${(h / maxDay) * 100}px`;
                  return (
                    <div key={d.date} className="flex flex-col items-center gap-1 h-full justify-end">
                      <span className="text-[10px] font-bold text-[var(--tx-334155)]">{d.scheduled ? fmtDur(d.scheduled) : ""}</span>
                      <div className="w-full max-w-[34px] flex flex-col-reverse rounded-md overflow-hidden bg-[var(--bg-F1F5F9)]" style={{ minHeight: 4 }}>
                        <div style={{ height: scale(d.scheduled), background: "#1D4ED8" }} />
                        {sharing && <div style={{ height: scale(d.revision), background: "#475569" }} />}
                        <div style={{ height: scale(free), background: bgc("#E2E8F0") }} />
                      </div>
                      <span className={`text-[11px] ${d.date === today ? "font-extrabold text-[var(--tx-1D4ED8)]" : "text-[var(--tx-64748B)]"}`}>{dayShort(d.date)}</span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-4 flex flex-col gap-3">
              <h2 className="m-0 text-[15px] font-extrabold">Progress by assignment</h2>
              {tracked.length === 0 && <span className="text-sm text-[var(--tx-475569)]">Nothing to show yet.</span>}
              {tracked
                .slice()
                .sort((a, b) => (a.assignment.dueDate < b.assignment.dueDate ? -1 : 1))
                .map((m) => (
                  <a key={m.assignment.id} href={`#/cc/a/${m.assignment.id}`} className="flex flex-col gap-1.5 no-underline text-[var(--tx-0F172A)]">
                    <span className="flex justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-bold min-w-0">
                        <SubjectBadge name={m.assignment.subject || "General"} color={color(m.assignment.subject)} size={26} />
                        <span className="truncate">{m.assignment.title}</span>
                      </span>
                      <span className="text-xs text-[var(--tx-475569)] shrink-0">
                        {m.tasksDone}/{m.tasksTotal} tasks · {m.pctHours}%
                      </span>
                    </span>
                    <Bar pct={m.pctHours} color={m.assignment.status === "submitted" ? "#16A34A" : "#1D4ED8"} />
                  </a>
                ))}
            </Card>
          </div>

          <aside className="flex flex-col gap-4">
            {next && (
              <Card className="p-4 flex flex-col gap-1.5 border-2 border-[var(--bd-BFDBFE)]">
                <span className="text-[11px] font-extrabold text-[var(--tx-475569)] tracking-wide">NEXT DEADLINE</span>
                <a href={`#/cc/a/${next.assignment.id}`} className="text-lg font-extrabold text-[var(--tx-0F172A)] no-underline">
                  {next.assignment.title}
                </a>
                <span className={`text-[28px] font-extrabold ${countdownTone(next)}`}>{countdown(next)}</span>
                <span className="text-xs text-[var(--tx-475569)]">
                  {dueText(next)} · {next.pctHours}% done
                </span>
              </Card>
            )}

            <Card className="p-4 flex flex-col gap-2.5">
              <h2 className="m-0 text-[15px] font-extrabold">Workload</h2>
              {[
                ["Hours of work left", fmtDur(t.remaining)],
                ["Planned this week", fmtDur(t.scheduledThisWeek)],
                ["Coursework time free this week", fmtDur(t.availableThisWeek)],
                ["Logged this week", fmtDur(t.loggedThisWeek)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm">
                  <span className="text-[var(--tx-475569)]">{k}</span>
                  <b>{v}</b>
                </div>
              ))}
              {t.deficit > 0 ? (
                <div className="bg-[var(--bg-FEE2E2)] text-[var(--tx-7F1D1D)] rounded-lg px-3 py-2 text-[13px] font-semibold">Short by {fmtDur(t.deficit)} before your deadlines. Add study time in Settings or trim tasks.</div>
              ) : (
                <div className="bg-[var(--bg-DCFCE7)] text-[var(--tx-14532D)] rounded-lg px-3 py-2 text-[13px] font-semibold flex items-center gap-1.5">{Icon.check()} Everything fits before its deadline.</div>
              )}
              {sharing && (
                <p className="m-0 text-xs text-[var(--tx-475569)]">
                  {crunch
                    ? "Deadlines are tight, so coursework is using some of your revision time (up to the share set in Settings). Exam Rescue has re-planned around it."
                    : "Planned around your Exam Rescue revision, using the same study hours."}
                </p>
              )}
            </Card>

            <Card className="p-4 flex flex-col gap-2.5">
              <h2 className="m-0 text-[15px] font-extrabold">Upcoming deadlines</h2>
              {upcoming.length === 0 && <span className="text-sm text-[var(--tx-475569)]">No active deadlines.</span>}
              <ol className="list-none m-0 p-0 flex flex-col">
                {upcoming.slice(0, 6).map((m, i) => (
                  <li key={m.assignment.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={`w-2.5 h-2.5 rounded-full mt-1.5 ${m.overdue ? "bg-[#DC2626]" : "bg-[#1D4ED8]"}`} />
                      {i < Math.min(5, upcoming.length - 1) && <span className="w-px flex-1 bg-[var(--bg-CBD5E1)]" />}
                    </div>
                    <a href={`#/cc/a/${m.assignment.id}`} className="flex-1 min-w-0 pb-3 no-underline text-[var(--tx-0F172A)]">
                      <span className="flex justify-between gap-2">
                        <span className="text-sm font-bold truncate">{m.assignment.title}</span>
                        <LabelBadge label={m.label} />
                      </span>
                      <span className={`text-xs font-semibold ${countdownTone(m)}`}>
                        {fmtShort(m.assignment.dueDate)} · {countdown(m)}
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </Card>

            <Card className="p-4 flex flex-col gap-3">
              <h2 className="m-0 text-[15px] font-extrabold">Completion</h2>
              <div className="flex items-center gap-3">
                <span className="text-[30px] font-extrabold text-[var(--tx-1D4ED8)]">{t.completionPct}%</span>
                <span className="text-xs text-[var(--tx-475569)]">
                  of all coursework done
                  <br />
                  {tasksDone} of {tasksAll} tasks ticked off
                </span>
              </div>
              <Bar pct={t.completionPct} />
              {[...subjects.entries()].map(([name, s]) => (
                <div key={name} className="flex flex-col gap-1">
                  <span className="flex justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Dot color={color(name)} />
                      {name}
                    </span>
                    <span className="text-[var(--tx-475569)]">{Math.round((s.done / s.total) * 100)}%</span>
                  </span>
                  <Bar pct={(s.done / s.total) * 100} color={color(name)} h={5} />
                </div>
              ))}
            </Card>
          </aside>
        </div>
      </div>
      <CwLogSheet preset={log} onClose={() => setLog(null)} />
      <AssignmentSheet open={adding} onClose={() => setAdding(false)} />
    </>
  );

  function Header() {
    return (
      <header className="pt-6 pb-3 flex justify-between items-start gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-[var(--tx-475569)]">{fmtLong(today)}</span>
          <h1 className="m-0 text-[26px] lg:text-[32px] font-extrabold tracking-tight">{hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening"}: here's your coursework</h1>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => setAdding(true)} className="hidden lg:flex h-11 px-4 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm items-center gap-1.5">
            {Icon.plus(18)} Add assignment
          </button>
          <button onClick={() => setAdding(true)} aria-label="Add assignment" className="lg:hidden w-11 h-11 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center">
            {Icon.plus()}
          </button>
          <AppsLink />
        </div>
      </header>
    );
  }
}
