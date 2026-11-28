import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { Label, Sheet, Toggle, inputCls } from "../components/ui";
import { addLog, findA, setTaskDone } from "./actions";
import { selectCls, textareaCls } from "./ui";

export interface CwLogPreset {
  assignmentId?: string;
  taskId?: string | null;
  hours?: number;
  sessionKey?: string | null;
}

const TIMES = [0.5, 1, 1.5, 2];

export function CwLogSheet({ preset, onClose }: { preset: CwLogPreset | null; onClose: () => void }) {
  const { cw, cwPlan, updateCw, today } = useStore();
  const [aId, setAId] = useState("");
  const [tId, setTId] = useState("");
  const [date, setDate] = useState(today);
  const [hours, setHours] = useState(1);
  const [notes, setNotes] = useState("");
  const [finished, setFinished] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const active = cw.assignments.filter((a) => a.status === "active");
  useEffect(() => {
    if (!preset) return;
    const a = preset.assignmentId ?? active[0]?.id ?? "";
    setAId(a);
    const next = preset.taskId ?? cwPlan.byId.get(a)?.nextTask?.id ?? "";
    setTId(next && !next.endsWith(":work") ? next : "");
    setDate(today);
    setHours(preset.hours ?? 1);
    setNotes("");
    setErr(null);
    setBusy(false);
    const info = preset.taskId ? cwPlan.tasks.get(preset.taskId) : null;
    setFinished(!!info && preset.hours !== undefined && preset.hours >= info.remaining - 1e-6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  const a = findA(cw, aId);
  const myTasks = a ? a.tasks.filter((t) => t.ownerId === null && t.estHours > 0) : [];
  const alreadyLogged = !!preset?.sessionKey && cw.logs.some((l) => l.sessionKey === preset.sessionKey);

  const save = () => {
    if (busy) return;
    setErr(null);
    if (!a) return setErr("Choose an assignment.");
    if (myTasks.length && !tId) return setErr("Choose the task you worked on.");
    if (!(hours > 0) || hours > 12) return setErr("Enter between 15 minutes and 12 hours.");
    if (date > today) return setErr("You can't log time in the future.");
    if (alreadyLogged) return setErr("This session is already logged.");
    setBusy(true);
    let ok = false;
    updateCw((d) => {
      ok = addLog(d, { date, assignmentId: a.id, taskId: tId || null, hours: Math.round(hours * 4) / 4, notes: notes.trim(), sessionKey: date === today ? preset?.sessionKey ?? null : null });
      if (ok && finished && tId) setTaskDone(d, a.id, tId, true, today);
    });
    onClose();
  };

  return (
    <Sheet open={!!preset} onClose={onClose} title="Log your work">
      {alreadyLogged ? (
        <p className="text-sm text-[var(--tx-475569)]">You've already logged this session. Your plan has been updated.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-col gap-3.5"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="l-a">Assignment</Label>
            <select
              id="l-a"
              className={selectCls}
              value={aId}
              onChange={(e) => {
                setAId(e.target.value);
                const nt = cwPlan.byId.get(e.target.value)?.nextTask?.id ?? "";
                setTId(nt.endsWith(":work") ? "" : nt);
              }}
            >
              {active.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </div>
          {myTasks.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="l-t">Task</Label>
              <select id="l-t" className={selectCls} value={tId} onChange={(e) => setTId(e.target.value)}>
                <option value="">Choose a task…</option>
                {myTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.done ? "✓ " : ""}
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label>How long?</Label>
            <div className="flex flex-wrap gap-1.5 items-center">
              {TIMES.map((h) => (
                <button key={h} type="button" aria-pressed={hours === h} onClick={() => setHours(h)} className={`h-10 px-3.5 rounded-[10px] text-sm ${hours === h ? "border-2 border-[var(--bd-1D4ED8)] bg-[var(--bg-EFF6FF)] text-[var(--tx-1D4ED8)] font-bold" : "border border-[var(--bd-CBD5E1)] font-semibold"}`}>
                  {h < 1 ? "30 min" : `${h}h`}
                </button>
              ))}
              <input aria-label="Hours" type="number" inputMode="decimal" min={0.25} max={12} step={0.25} value={hours} onChange={(e) => setHours(Number(e.target.value))} className={inputCls.replace("w-full", "w-24").replace("h-11", "h-10")} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="l-d">Date</Label>
            <input id="l-d" type="date" max={today} className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="l-n">Notes (optional)</Label>
            <textarea id="l-n" rows={2} maxLength={1000} className={textareaCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you get done?" />
          </div>
          {tId && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">This task is finished</span>
              <Toggle on={finished} onChange={setFinished} label="Task finished" />
            </div>
          )}
          {err && (
            <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
              {err}
            </p>
          )}
          <button type="submit" disabled={busy} className="h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold disabled:opacity-60">
            Save
          </button>
        </form>
      )}
    </Sheet>
  );
}
