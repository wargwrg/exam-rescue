import { useState } from "react";
import { useStore } from "../lib/store";
import { DEFAULT_HOURS } from "../lib/cw/templates";
import { TYPE_LABELS, type AssignmentType } from "../lib/cw/types";
import { Label, Segmented, Sheet, inputCls } from "../components/ui";
import { applyDraft, blankDraft, createAssignment, draftFrom, estimateFromWords, findA, validateDraft, type AssignmentDraft } from "./actions";
import { selectCls, textareaCls } from "./ui";
import { go } from "../lib/router";

/** The assignment fields, used in setup and in the add/edit sheet. */
export function AssignmentFields({ d, set, isNew, compact = false }: { d: AssignmentDraft; set: (d: AssignmentDraft) => void; isNew: boolean; compact?: boolean }) {
  const { cw, data } = useStore();
  const [more, setMore] = useState(!compact && !isNew);
  const subjects = Array.from(new Set([...cw.assignments.map((a) => a.subject), ...data.subjects.map((s) => s.name)].filter(Boolean))).sort();
  const p = (patch: Partial<AssignmentDraft>) => set({ ...d, ...patch });
  const words = estimateFromWords(d.words);
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="a-title">Assignment title</Label>
        <input id="a-title" className={inputCls} maxLength={120} value={d.title} onChange={(e) => p({ title: e.target.value })} placeholder="e.g. Economics essay: market failure" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="a-subject">Subject or module</Label>
          <input id="a-subject" list="a-subjects" className={inputCls} maxLength={60} value={d.subject} onChange={(e) => p({ subject: e.target.value })} placeholder="e.g. Economics" />
          <datalist id="a-subjects">
            {subjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="a-type">Type</Label>
          <select
            id="a-type"
            className={selectCls}
            value={d.type}
            onChange={(e) => {
              const type = e.target.value as AssignmentType;
              // update the suggested hours if the student hasn't typed their own
              const prevDefault = String(DEFAULT_HOURS[d.type]);
              p({ type, estHours: d.estHours === prevDefault || d.estHours === "" ? String(DEFAULT_HOURS[type]) : d.estHours });
            }}
          >
            {(Object.keys(TYPE_LABELS) as AssignmentType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="a-due">Due date</Label>
          <input id="a-due" type="date" className={inputCls} value={d.dueDate} onChange={(e) => p({ dueDate: e.target.value })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="a-time">Due time</Label>
          <input id="a-time" type="time" className={inputCls} value={d.dueTime} onChange={(e) => p({ dueTime: e.target.value })} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="a-hours">Estimated hours of work</Label>
        <div className="flex gap-2 items-center">
          <input id="a-hours" type="number" inputMode="decimal" min={0.5} max={1000} step={0.5} className={inputCls.replace("w-full", "w-[120px]")} value={d.estHours} onChange={(e) => p({ estHours: e.target.value })} />
          <span className="text-xs text-[var(--tx-475569)]">Typical {TYPE_LABELS[d.type].toLowerCase()}: about {DEFAULT_HOURS[d.type]}h</span>
        </div>
        {d.type === "essay" && (
          <div className="flex gap-2 items-center text-xs text-[var(--tx-475569)]">
            <label htmlFor="a-words">Word count (optional)</label>
            <input id="a-words" type="number" inputMode="numeric" min={0} className={inputCls.replace("w-full", "w-[110px]").replace("h-11", "h-9")} value={d.words} onChange={(e) => p({ words: e.target.value })} placeholder="3000" />
            {words !== null && (
              <button type="button" onClick={() => p({ estHours: String(words) })} className="text-[var(--tx-1D4ED8)] font-bold min-h-9">
                Use ≈{words}h
              </button>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>How important is it?</Label>
        <Segmented label="Importance" value={d.importance} onChange={(v) => p({ importance: v })} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: ["Low", "", "Normal", "", "Top"][v - 1] || String(v) }))} />
      </div>
      {isNew && (
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-1 w-4 h-4" checked={d.useTemplate} onChange={(e) => p({ useTemplate: e.target.checked })} />
          <span>
            <b>Split it into milestones for me</b>
            <span className="block text-xs text-[var(--tx-475569)]">Uses the {TYPE_LABELS[d.type].toLowerCase()} template. You can edit, add, remove or reorder them later.</span>
          </span>
        </label>
      )}
      {!more ? (
        <button type="button" onClick={() => setMore(true)} className="self-start text-sm font-semibold text-[var(--tx-1D4ED8)] min-h-11">
          + More details (start date, grade weight, notes)
        </button>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="a-start">Start date (optional)</Label>
              <input id="a-start" type="date" className={inputCls} value={d.startDate} onChange={(e) => p({ startDate: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="a-weight">Grade weight % (optional)</Label>
              <input id="a-weight" type="number" inputMode="decimal" min={0} max={100} className={inputCls} value={d.weight} onChange={(e) => p({ weight: e.target.value })} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="a-desc">Description</Label>
            <textarea id="a-desc" rows={2} maxLength={2000} className={textareaCls} value={d.description} onChange={(e) => p({ description: e.target.value })} placeholder="The question or brief, word limit, format…" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="a-notes">Personal notes</Label>
            <textarea id="a-notes" rows={2} maxLength={4000} className={textareaCls} value={d.notes} onChange={(e) => p({ notes: e.target.value })} />
          </div>
        </>
      )}
    </div>
  );
}

/** Add or edit an assignment in a sheet. */
export function AssignmentSheet({ open, onClose, editId }: { open: boolean; onClose: () => void; editId?: string | null }) {
  const { cw, updateCw, today } = useStore();
  const existing = editId ? findA(cw, editId) : undefined;
  const [d, setD] = useState<AssignmentDraft>(existing ? draftFrom(existing) : blankDraft());
  const [err, setErr] = useState<string | null>(null);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const key = `${open}-${editId ?? "new"}`;
  if (open && key !== lastKey) {
    setLastKey(key);
    setD(existing ? draftFrom(existing) : blankDraft());
    setErr(null);
  }
  if (!open && lastKey !== null) setLastKey(null);

  const save = () => {
    const e = validateDraft(d, today, !existing);
    if (e) return setErr(e);
    if (existing) {
      updateCw((x) => {
        const a = findA(x, existing.id);
        if (a) applyDraft(a, d);
      });
      onClose();
    } else {
      const a = createAssignment(d);
      updateCw((x) => {
        x.assignments.push(a);
      });
      onClose();
      go(`cc/a/${a.id}`);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit assignment" : "Add assignment"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-4"
      >
        <AssignmentFields d={d} set={setD} isNew={!existing} compact={!existing} />
        {err && (
          <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
            {err}
          </p>
        )}
        <button type="submit" className="h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold">
          {existing ? "Save changes" : "Add and plan it"}
        </button>
      </form>
    </Sheet>
  );
}
