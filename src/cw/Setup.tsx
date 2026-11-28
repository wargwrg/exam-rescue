import { useState } from "react";
import { fmtDur } from "./ui";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { WEEKDAY_NAMES } from "../lib/dates";
import type { Assignment, CwData } from "../lib/cw/types";
import { Card, Logo, Stepper, Toggle, inputCls } from "../components/ui";
import { blankDraft, createAssignment, newTask, validateDraft, type AssignmentDraft } from "./actions";
import { AssignmentFields } from "./AssignmentForm";

export function CwSetup() {
  const { cw, updateCw, data, today } = useStore();
  const [step, setStep] = useState(1);
  const [d, setD] = useState<AssignmentDraft>(blankDraft());
  const [a, setA] = useState<Assignment | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [weekly, setWeekly] = useState<CwData["weekly"]>([...cw.weekly] as CwData["weekly"]);
  const erReady = data.setupDone && data.subjects.some((s) => s.examDate >= today);
  const [share, setShare] = useState(erReady);
  const [extra, setExtra] = useState("");

  const next1 = () => {
    const e = validateDraft(d, today, true);
    if (e) return setErr(e);
    setErr(null);
    setA(createAssignment(d));
    setStep(2);
  };

  const finish = (withAssignment: boolean) => {
    updateCw((x) => {
      if (withAssignment && a) x.assignments.push({ ...a, tasks: a.tasks.filter((t) => t.name.trim()) });
      x.weekly = weekly;
      x.prefs.shareWithExamRescue = share;
      x.setupDone = true;
    });
    go("cc");
  };

  const totalH = a ? a.tasks.reduce((s, t) => s + t.estHours, 0) : 0;

  return (
    <div className="min-h-screen bg-[var(--bg-F8FAFC)]">
      <div className="bg-[var(--bg-14213D)] text-white">
        <div className="max-w-[640px] mx-auto px-5 pt-6 pb-6 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <Logo size={16} product="Coursework Command" />
            <a href="#/hub" className="text-sm text-[#CBD5E1] font-semibold min-h-11 flex items-center">
              All tools
            </a>
          </div>
          <div className="flex gap-1.5" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((s) => (
              <span key={s} className={`h-1.5 flex-1 rounded-full ${s <= step ? "bg-[#60A5FA]" : "bg-[#334155]"}`} />
            ))}
          </div>
          <h1 className="m-0 text-[26px] font-extrabold tracking-tight">
            {step === 1 ? "Add your first assignment" : step === 2 ? "Here's how we'll break it down" : "When can you work on it?"}
          </h1>
          <p className="m-0 text-sm text-[#CBD5E1]">
            {step === 1
              ? "Just the basics. You can add more detail later."
              : step === 2
                ? "Untick anything you don't need and adjust the hours. You can edit these any time."
                : "We'll plan your tasks into this time and warn you if something won't fit."}
          </p>
        </div>
      </div>
      <main className="max-w-[640px] mx-auto px-5 py-5 flex flex-col gap-4 pb-16">
        {step === 1 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              next1();
            }}
            className="flex flex-col gap-4"
          >
            <Card className="p-4">
              <AssignmentFields d={d} set={setD} isNew compact />
            </Card>
            {err && (
              <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
                {err}
              </p>
            )}
            <button type="submit" className="h-14 rounded-2xl bg-[var(--bg-1D4ED8)] text-white font-bold text-[17px]">
              Next: milestones
            </button>
            <button type="button" onClick={() => finish(false)} className="text-sm font-semibold text-[var(--tx-475569)] min-h-11">
              Skip for now
            </button>
          </form>
        )}

        {step === 2 && a && (
          <>
            <Card className="p-4 flex flex-col gap-2">
              <div className="flex justify-between items-baseline">
                <h2 className="m-0 text-[15px] font-extrabold truncate">{a.title}</h2>
                <span className="text-sm font-bold text-[var(--tx-1D4ED8)] shrink-0">{fmtDur(totalH)} total</span>
              </div>
              <ol className="list-none m-0 p-0 flex flex-col gap-1.5">
                {a.tasks.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-2.5 border border-[var(--bd-E2E8F0)] rounded-xl px-3 py-2">
                    <span className="w-5 text-xs font-bold text-[var(--tx-475569)]">{i + 1}</span>
                    <input aria-label={`Task ${i + 1} name`} value={t.name} maxLength={120} onChange={(e) => setA({ ...a, tasks: a.tasks.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) })} className="flex-1 min-w-0 text-sm font-semibold bg-transparent h-9 focus:outline-2 focus:outline-[var(--bd-2563EB)] rounded" />
                    {t.estHours === 0 && i === a.tasks.length - 1 ? (
                      <span className="text-xs text-[var(--tx-B45309)] font-bold">Milestone</span>
                    ) : (
                      <Stepper label={`hours for ${t.name}`} value={t.estHours} step={0.5} min={0.5} max={200} onChange={(v) => setA({ ...a, tasks: a.tasks.map((x) => (x.id === t.id ? { ...x, estHours: v } : x)) })} />
                    )}
                    <button
                      aria-label={`Remove ${t.name}`}
                      onClick={() =>
                        setA({
                          ...a,
                          tasks: a.tasks.filter((x) => x.id !== t.id).map((x) => ({ ...x, dependsOn: x.dependsOn.filter((y) => y !== t.id) })),
                        })
                      }
                      className="w-8 h-8 text-[var(--tx-94A3B8)] hover:text-[var(--tx-B91C1C)]"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ol>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!extra.trim()) return;
                  const t = newTask(extra.trim(), 1);
                  const tasks = [...a.tasks];
                  const last = tasks[tasks.length - 1];
                  if (last && last.estHours === 0) tasks.splice(tasks.length - 1, 0, t);
                  else tasks.push(t);
                  setA({ ...a, tasks });
                  setExtra("");
                }}
                className="flex gap-2"
              >
                <input aria-label="Add a task" className={inputCls} value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Add another step…" />
                <button type="submit" className="h-11 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm">
                  Add
                </button>
              </form>
            </Card>
            <button onClick={() => setStep(3)} disabled={!a.tasks.length} className="h-14 rounded-2xl bg-[var(--bg-1D4ED8)] text-white font-bold text-[17px] disabled:opacity-50">
              Next: my study time
            </button>
            <button onClick={() => setStep(1)} className="text-sm font-semibold text-[var(--tx-475569)] min-h-11">
              Back
            </button>
          </>
        )}

        {step === 3 && (
          <>
            {erReady && (
              <Card className="p-4 flex items-start justify-between gap-3">
                <span className="text-sm">
                  <b>Use my Exam Rescue study hours</b>
                  <span className="block text-xs text-[var(--tx-475569)] mt-0.5">
                    Your revision keeps its time and coursework fits into what's left, so nothing gets double-booked. ({data.weekly.map((h, i) => `${WEEKDAY_NAMES[i].slice(0, 3)} ${h}h`).join(", ")})
                  </span>
                </span>
                <Toggle on={share} onChange={setShare} label="Use my Exam Rescue study hours" />
              </Card>
            )}
            {!share && (
              <Card className="p-4 flex flex-col gap-3">
                <span className="text-sm font-bold">Hours for coursework each day</span>
                {WEEKDAY_NAMES.map((name, i) => (
                  <div key={name} className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{name}</span>
                    <Stepper label={`hours on ${name}`} value={weekly[i]} max={16} onChange={(v) => setWeekly(weekly.map((x, k) => (k === i ? v : x)) as CwData["weekly"])} />
                  </div>
                ))}
                <span className="text-xs text-[var(--tx-475569)]">{fmtDur(weekly.reduce((s, h) => s + h, 0))} a week</span>
              </Card>
            )}
            <button onClick={() => finish(true)} className="h-14 rounded-2xl bg-[var(--bg-1D4ED8)] text-white font-bold text-[17px]">
              Build my plan
            </button>
            <button onClick={() => setStep(2)} className="text-sm font-semibold text-[var(--tx-475569)] min-h-11">
              Back
            </button>
          </>
        )}
      </main>
    </div>
  );
}
