import { useState } from "react";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { uid } from "../lib/demo";
import { fmtShort, isValidISO } from "../lib/dates";
import { TYPE_LABELS, type CwTask, type TaskPriority } from "../lib/cw/types";
import { BackHeader, Bar, Card, Dot, Icon, Label, Segmented, Sheet, inputCls } from "../components/ui";
import { askConfirm } from "../components/Confirm";
import { deleteAssignment, deleteMember, deleteTask, findA, moveTask, newTask, setTaskDone } from "./actions";
import { AssignmentSheet } from "./AssignmentForm";
import { CwLogSheet, type CwLogPreset } from "./LogSheet";
import { LabelBadge, StatusText, Warning, countdown, countdownTone, dueText, selectCls, useSubjectColor, fmtDur } from "./ui";

const PRIORITY = ["", "Low", "Normal", "High"];

export function CwAssignmentDetail({ id }: { id: string }) {
  const { cw, cwPlan, updateCw, today } = useStore();
  const color = useSubjectColor();
  const [editing, setEditing] = useState(false);
  const [taskEdit, setTaskEdit] = useState<string | null>(null);
  const [log, setLog] = useState<CwLogPreset | null>(null);
  const [why, setWhy] = useState(false);
  const [newName, setNewName] = useState("");
  const [newHours, setNewHours] = useState("1");
  const [member, setMember] = useState({ name: "", role: "" });
  const m = cwPlan.byId.get(id);
  const a = findA(cw, id);

  if (!m || !a)
    return (
      <>
        <BackHeader onBack={() => go("cc/assignments")} />
        <Card className="p-5 text-sm">This assignment no longer exists.</Card>
      </>
    );

  const warnings = cwPlan.warnings.filter((w) => w.assignmentId === id);
  const logs = cw.logs.filter((l) => l.assignmentId === id).sort((x, y) => y.date.localeCompare(x.date));
  const showGroup = a.type === "group" || a.members.length > 0;
  const memberName = (mid: string | null) => (mid ? a.members.find((x) => x.id === mid)?.name ?? "Teammate" : "Me");

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Number(newHours);
    if (!newName.trim() || !(h >= 0) || h > 500) return;
    updateCw((d) => {
      const x = findA(d, id);
      if (!x) return;
      const t = newTask(newName.trim().slice(0, 120), Math.round(h * 4) / 4);
      // a new task goes before a final zero-hour milestone like "Submit"
      const last = x.tasks[x.tasks.length - 1];
      if (last && last.estHours === 0) {
        t.dependsOn = [];
        last.dependsOn = Array.from(new Set([...last.dependsOn, t.id]));
        x.tasks.splice(x.tasks.length - 1, 0, t);
      } else x.tasks.push(t);
    });
    setNewName("");
    setNewHours("1");
  };

  const setStatus = (status: "active" | "submitted" | "archived") =>
    updateCw((d) => {
      const x = findA(d, id);
      if (!x) return;
      x.status = status;
      x.submittedAt = status === "submitted" ? today : null;
      if (status === "submitted") for (const t of x.tasks) if (t.estHours === 0 && !t.done) setTaskDone(d, id, t.id, true, today);
    });

  const remove = async () => {
    if (!(await askConfirm(`Delete “${a.title}”, its tasks and its logged time? This can't be undone.`, "Delete assignment"))) return;
    updateCw((d) => deleteAssignment(d, id));
    go("cc/assignments");
  };

  return (
    <>
      <BackHeader onBack={() => go("cc/assignments")}>
        <span className="text-sm font-semibold text-[var(--tx-475569)]">Assignments</span>
      </BackHeader>
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--tx-475569)]">
            <Dot color={color(a.subject)} />
            {a.subject || "General"} · {TYPE_LABELS[a.type]}
            {a.weight !== null ? ` · ${a.weight}% of grade` : ""}
          </span>
          <h1 className="m-0 text-[26px] lg:text-[30px] font-extrabold tracking-tight leading-tight">{a.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <LabelBadge label={m.label} />
            <StatusText status={m.status} />
            <span className="text-[13px] text-[var(--tx-475569)]">{dueText(m)}</span>
            <span className={`text-[13px] font-bold ${countdownTone(m)}`}>{countdown(m)}</span>
          </div>
          {a.description && <p className="m-0 mt-1 text-sm text-[var(--tx-334155)] whitespace-pre-wrap">{a.description}</p>}
        </header>

        <div className="flex flex-wrap gap-2">
          {a.status === "active" && (
            <button onClick={() => setLog({ assignmentId: id })} className="h-11 px-4 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold text-sm flex items-center gap-1.5">
              {Icon.clock()} Log time
            </button>
          )}
          <button onClick={() => setEditing(true)} className="h-11 px-4 rounded-xl border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] font-bold text-sm flex items-center gap-1.5">
            {Icon.edit(16)} Edit details
          </button>
          {a.status === "active" ? (
            <button onClick={() => setStatus("submitted")} className="h-11 px-4 rounded-xl border border-[var(--bd-86EFAC)] bg-[var(--bg-F0FDF4)] text-[var(--tx-14532D)] font-bold text-sm flex items-center gap-1.5">
              {Icon.check()} Mark submitted
            </button>
          ) : (
            <button onClick={() => setStatus("active")} className="h-11 px-4 rounded-xl border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] font-bold text-sm">
              Reopen
            </button>
          )}
          {a.status !== "archived" && (
            <button onClick={() => setStatus("archived")} className="h-11 px-4 rounded-xl border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] font-semibold text-sm text-[var(--tx-475569)]">
              Archive
            </button>
          )}
          <button onClick={remove} className="h-11 px-3 rounded-xl text-[var(--tx-B91C1C)] font-semibold text-sm flex items-center gap-1.5">
            {Icon.trash(16)} Delete
          </button>
        </div>

        {warnings.length > 0 && (
          <div className="flex flex-col gap-2">
            {warnings.map((w, i) => (
              <Warning key={i} level={w.level}>
                {w.text}
              </Warning>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr] items-start">
          <section aria-labelledby="tasks-h" className="flex flex-col gap-2">
            <div className="flex justify-between items-baseline">
              <h2 id="tasks-h" className="m-0 text-[19px] font-extrabold tracking-tight">
                Tasks and milestones
              </h2>
              <span className="text-[13px] text-[var(--tx-475569)] font-semibold">
                {m.tasksDone}/{m.tasksTotal} done
              </span>
            </div>
            <ul className="list-none m-0 p-0 flex flex-col gap-1.5">
              {a.tasks.map((t, i) => {
                const info = cwPlan.tasks.get(t.id);
                const milestone = t.estHours === 0;
                return (
                  <li key={t.id} className={`bg-[var(--bg-FFFFFF)] border rounded-xl px-3 py-2.5 flex items-center gap-2.5 ${t.done ? "border-[var(--bd-E2E8F0)] opacity-70" : "border-[var(--bd-E2E8F0)]"}`}>
                    <input
                      type="checkbox"
                      className="w-5 h-5 shrink-0 accent-[#1D4ED8]"
                      checked={t.done}
                      aria-label={`Mark “${t.name}” ${t.done ? "not done" : "done"}`}
                      onChange={(e) => updateCw((d) => setTaskDone(d, id, t.id, e.target.checked, today))}
                    />
                    <button onClick={() => setTaskEdit(t.id)} className="flex-1 min-w-0 text-left flex flex-col gap-0.5 min-h-11 justify-center">
                      <span className={`text-[15px] font-bold inline-flex items-center gap-1.5 ${t.done ? "line-through" : ""}`}>
                        {milestone && <span className="text-[var(--tx-B45309)]">{Icon.flag(14)}</span>}
                        {t.name}
                      </span>
                      <span className="text-xs text-[var(--tx-475569)] flex flex-wrap gap-x-2">
                        {milestone ? <span>Milestone · {fmtShort(a.dueDate)}</span> : <span>{fmtDur(t.estHours)}{info && info.logged > 0 ? ` · ${fmtDur(info.logged)} logged` : ""}</span>}
                        {t.ownerId && <span className="font-semibold text-[var(--tx-7C3AED)]">{memberName(t.ownerId)}</span>}
                        {t.priority !== 2 && <span className={t.priority === 3 ? "text-[var(--tx-B91C1C)] font-semibold" : ""}>{PRIORITY[t.priority]} priority</span>}
                        {!t.done && info?.firstDate && <span>Planned {info.firstDate === info.lastDate ? fmtShort(info.firstDate) : `${fmtShort(info.firstDate)} – ${fmtShort(info.lastDate!)}`}</span>}
                        {!t.done && info?.blocked && !milestone && !info.firstDate && <span className="text-[var(--tx-B45309)]">Waiting on earlier steps</span>}
                        {isValidISO(t.targetDate) && <span className={info?.pastTarget || info?.missesTarget ? "text-[var(--tx-B91C1C)] font-semibold" : ""}>Target {fmtShort(t.targetDate)}</span>}
                      </span>
                    </button>
                    <div className="flex flex-col">
                      <button aria-label="Move up" disabled={i === 0} onClick={() => updateCw((d) => moveTask(d, id, t.id, -1))} className="w-8 h-6 flex items-center justify-center text-[var(--tx-475569)] disabled:opacity-25">
                        {Icon.up(16)}
                      </button>
                      <button aria-label="Move down" disabled={i === a.tasks.length - 1} onClick={() => updateCw((d) => moveTask(d, id, t.id, 1))} className="w-8 h-6 flex items-center justify-center text-[var(--tx-475569)] disabled:opacity-25">
                        {Icon.down(16)}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <form onSubmit={addTask} className="flex gap-2 items-center">
              <input aria-label="New task name" className={inputCls} maxLength={120} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a task…" />
              <input aria-label="Hours for new task" type="number" inputMode="decimal" min={0} max={500} step={0.25} className={inputCls.replace("w-full", "w-20 shrink-0")} value={newHours} onChange={(e) => setNewHours(e.target.value)} />
              <button type="submit" disabled={!newName.trim()} className="h-11 px-4 rounded-xl bg-[var(--bg-14213D)] text-white font-bold text-sm disabled:opacity-40">
                Add
              </button>
            </form>
            <p className="m-0 text-xs text-[var(--tx-475569)]">Tap a task to change its hours, priority, target date, owner or which steps it waits for. Use the arrows to reorder.</p>
          </section>

          <aside className="flex flex-col gap-4">
            <Card className="p-4 flex flex-col gap-2.5">
              <h2 className="m-0 text-[15px] font-extrabold">Progress</h2>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--tx-475569)]">Work done</span>
                <b>{m.pctHours}%</b>
              </div>
              <Bar pct={m.pctHours} />
              {[
                ["Estimated work", fmtDur(m.totalHours)],
                ["Work remaining", fmtDur(m.remaining)],
                ["Time logged", fmtDur(m.hoursLogged)],
                ["Recommended pace", m.remaining ? `~${fmtDur(m.perDayNeeded)} per study day` : "Done"],
                ["Planned to finish", m.plannedFinish ? fmtShort(m.plannedFinish) : m.remaining ? "Won't fit in time" : "Done"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm">
                  <span className="text-[var(--tx-475569)]">{k}</span>
                  <b className={v === "Won't fit in time" ? "text-[var(--tx-B91C1C)]" : ""}>{v}</b>
                </div>
              ))}
              {a.status === "active" && (
                <>
                  <button onClick={() => setWhy(!why)} className="self-start text-[13px] font-semibold text-[var(--tx-1D4ED8)] min-h-9">
                    {why ? "Hide" : "Why is this"} {m.label.toLowerCase()} priority?
                  </button>
                  {why && (
                    <div className="text-xs text-[var(--tx-334155)] flex flex-col gap-1 bg-[var(--bg-F8FAFC)] rounded-lg p-3">
                      <span>
                        Score <b>{m.score}</b> / 100 =
                      </span>
                      <span>Deadline urgency: {m.scoreParts.urgency} / 35</span>
                      <span>Time pressure (work vs free time): {m.scoreParts.pressure} / 35</span>
                      <span>Importance: {m.scoreParts.importance} / 15</span>
                      <span>Behind schedule: {m.scoreParts.lag} / 15</span>
                      <span className="text-[var(--tx-475569)] mt-1">Critical also applies when it's overdue, due within a day, or won't fit in time.</span>
                    </div>
                  )}
                </>
              )}
            </Card>

            {showGroup && (
              <Card className="p-4 flex flex-col gap-2.5">
                <h2 className="m-0 text-[15px] font-extrabold flex items-center gap-1.5">{Icon.users()} Group members</h2>
                <p className="m-0 text-xs text-[var(--tx-475569)]">Give tasks to teammates to track their part. Only your own tasks go into your plan.</p>
                {a.members.map((mem) => {
                  const theirs = a.tasks.filter((t) => t.ownerId === mem.id);
                  const done = theirs.filter((t) => t.done).length;
                  return (
                    <div key={mem.id} className="flex flex-col gap-1">
                      <div className="flex justify-between items-center gap-2 text-sm">
                        <span className="min-w-0">
                          <b>{mem.name}</b>
                          {mem.role && <span className="text-[var(--tx-475569)]"> · {mem.role}</span>}
                        </span>
                        <span className="text-xs text-[var(--tx-475569)] shrink-0">
                          {done}/{theirs.length} tasks
                          <button
                            aria-label={`Remove ${mem.name}`}
                            onClick={async () => {
                              if (await askConfirm(`Remove ${mem.name}? Their tasks go back to you.`, "Remove")) updateCw((d) => deleteMember(d, id, mem.id));
                            }}
                            className="ml-2 text-[var(--tx-B91C1C)] align-middle"
                          >
                            {Icon.x(14)}
                          </button>
                        </span>
                      </div>
                      <Bar pct={theirs.length ? (done / theirs.length) * 100 : 0} color="#7C3AED" h={5} />
                      {theirs.filter((t) => isValidISO(t.targetDate) && !t.done).map((t) => (
                        <span key={t.id} className={`text-xs ${t.targetDate < today ? "text-[var(--tx-B91C1C)] font-semibold" : "text-[var(--tx-475569)]"}`}>
                          {t.name}: due {fmtShort(t.targetDate)}
                        </span>
                      ))}
                    </div>
                  );
                })}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!member.name.trim()) return;
                    updateCw((d) => {
                      findA(d, id)?.members.push({ id: uid(), name: member.name.trim().slice(0, 60), role: member.role.trim().slice(0, 80) });
                    });
                    setMember({ name: "", role: "" });
                  }}
                  className="flex flex-col gap-2"
                >
                  <div className="flex gap-2">
                    <input aria-label="Teammate name" className={inputCls} value={member.name} onChange={(e) => setMember({ ...member, name: e.target.value })} placeholder="Name" />
                    <input aria-label="Responsibility" className={inputCls} value={member.role} onChange={(e) => setMember({ ...member, role: e.target.value })} placeholder="Responsibility" />
                  </div>
                  <button type="submit" disabled={!member.name.trim()} className="h-10 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm disabled:opacity-40">
                    Add teammate
                  </button>
                </form>
              </Card>
            )}
            {!showGroup && (
              <button
                onClick={() => updateCw((d) => void findA(d, id)?.members.push({ id: uid(), name: "Teammate 1", role: "" }))}
                className="self-start text-[13px] font-semibold text-[var(--tx-1D4ED8)] min-h-9"
              >
                + Working with others? Track teammates
              </button>
            )}

            <Card className="p-4 flex flex-col gap-2">
              <h2 className="m-0 text-[15px] font-extrabold">Time log</h2>
              {logs.length === 0 && <span className="text-sm text-[var(--tx-475569)]">Nothing logged yet.</span>}
              {logs.map((l) => (
                <div key={l.id} className="flex items-start gap-2 text-sm border-b border-[var(--bd-F1F5F9)] pb-2 last:border-0">
                  <div className="flex-1 min-w-0">
                    <b>{fmtDur(l.hours)}</b> · {fmtShort(l.date)} · {a.tasks.find((t) => t.id === l.taskId)?.name ?? "General work"}
                    {l.notes && <div className="text-xs text-[var(--tx-475569)] whitespace-pre-wrap">{l.notes}</div>}
                  </div>
                  <button
                    aria-label="Delete this log"
                    onClick={async () => {
                      if (await askConfirm("Delete this time log?", "Delete")) updateCw((d) => void (d.logs = d.logs.filter((x) => x.id !== l.id)));
                    }}
                    className="text-[var(--tx-94A3B8)] hover:text-[var(--tx-B91C1C)]"
                  >
                    {Icon.trash(16)}
                  </button>
                </div>
              ))}
            </Card>

            {a.notes && (
              <Card className="p-4 flex flex-col gap-1">
                <h2 className="m-0 text-[15px] font-extrabold">Notes</h2>
                <p className="m-0 text-sm whitespace-pre-wrap">{a.notes}</p>
              </Card>
            )}
          </aside>
        </div>
      </div>
      <AssignmentSheet open={editing} onClose={() => setEditing(false)} editId={id} />
      <TaskSheet aId={id} taskId={taskEdit} onClose={() => setTaskEdit(null)} />
      <CwLogSheet preset={log} onClose={() => setLog(null)} />
    </>
  );
}

function TaskSheet({ aId, taskId, onClose }: { aId: string; taskId: string | null; onClose: () => void }) {
  const { cw, updateCw } = useStore();
  const a = findA(cw, aId);
  const t = a?.tasks.find((x) => x.id === taskId);
  const [draft, setDraft] = useState<CwTask | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (t && (!draft || draft.id !== t.id)) {
    setDraft({ ...t, dependsOn: [...t.dependsOn] });
    setErr(null);
  }
  if (!t && draft) setDraft(null);
  if (!a || !t || !draft) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;

  const save = () => {
    if (!draft.name.trim()) return setErr("Give the task a name.");
    if (!(draft.estHours >= 0) || draft.estHours > 500) return setErr("Hours must be between 0 and 500.");
    if (draft.targetDate && !isValidISO(draft.targetDate)) return setErr("Pick a valid target date or leave it empty.");
    updateCw((d) => {
      const x = findA(d, aId)?.tasks.find((y) => y.id === t.id);
      if (!x) return;
      Object.assign(x, { ...draft, name: draft.name.trim().slice(0, 120), estHours: Math.round(draft.estHours * 4) / 4, dependsOn: draft.dependsOn.filter((id) => id !== x.id) });
    });
    onClose();
  };
  const others = a.tasks.filter((x) => x.id !== t.id);
  return (
    <Sheet open onClose={onClose} title="Edit task">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="t-name">Task</Label>
          <input id="t-name" className={inputCls} maxLength={120} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="t-h">Estimated hours</Label>
            <input id="t-h" type="number" inputMode="decimal" min={0} max={500} step={0.25} className={inputCls} value={draft.estHours} onChange={(e) => setDraft({ ...draft, estHours: Number(e.target.value) })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="t-target">Target date</Label>
            <input id="t-target" type="date" className={inputCls} value={draft.targetDate} onChange={(e) => setDraft({ ...draft, targetDate: e.target.value })} />
          </div>
        </div>
        <p className="m-0 -mt-2 text-xs text-[var(--tx-475569)]">0 hours makes it a milestone (like "Submit") that isn't scheduled.</p>
        <div className="flex flex-col gap-1.5">
          <Label>Priority</Label>
          <Segmented<TaskPriority> label="Priority" value={draft.priority} onChange={(v) => setDraft({ ...draft, priority: v })} options={[1, 2, 3].map((v) => ({ value: v as TaskPriority, label: PRIORITY[v] }))} />
        </div>
        {a.members.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="t-owner">Who's doing it?</Label>
            <select id="t-owner" className={selectCls} value={draft.ownerId ?? ""} onChange={(e) => setDraft({ ...draft, ownerId: e.target.value || null })}>
              <option value="">Me (goes in my plan)</option>
              {a.members.map((mem) => (
                <option key={mem.id} value={mem.id}>
                  {mem.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {others.length > 0 && (
          <fieldset className="flex flex-col gap-1.5 border-0 p-0 m-0">
            <legend className="text-xs font-bold text-[var(--tx-475569)] tracking-wide uppercase mb-1.5">Starts after</legend>
            <div className="flex flex-col gap-1 max-h-44 overflow-y-auto">
              {others.map((o) => (
                <label key={o.id} className="flex items-center gap-2 text-sm min-h-8">
                  <input
                    type="checkbox"
                    className="w-4 h-4"
                    checked={draft.dependsOn.includes(o.id)}
                    onChange={(e) => setDraft({ ...draft, dependsOn: e.target.checked ? [...draft.dependsOn, o.id] : draft.dependsOn.filter((x) => x !== o.id) })}
                  />
                  {o.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {err && (
          <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
            {err}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              if (!(await askConfirm(`Delete the task “${t.name}”?`, "Delete task"))) return;
              updateCw((d) => deleteTask(d, aId, t.id));
              onClose();
            }}
            className="h-12 px-4 rounded-xl border border-[var(--bd-FECACA)] text-[var(--tx-B91C1C)] font-bold"
          >
            Delete
          </button>
          <button type="submit" className="flex-1 h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold">
            Save task
          </button>
        </div>
      </form>
    </Sheet>
  );
}
