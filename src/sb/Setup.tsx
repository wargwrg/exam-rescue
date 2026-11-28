import { useState } from "react";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { uid } from "../lib/demo";
import { WEEKDAY_SHORT, isValidISO } from "../lib/dates";
import type { JobType, SbData } from "../lib/sb/types";
import { Card, Label, Logo, Stepper, inputCls } from "../components/ui";
import { parseAmount, selectCls } from "./ui";
import { JOB_COLORS } from "./actions";

export const CURRENCIES = ["EUR", "GBP", "USD", "AUD", "CAD", "CHF", "SEK", "NOK", "DKK", "PLN", "CZK", "HUF", "INR", "ZAR", "NZD"];
export const JOB_TYPES: { value: JobType; label: string }[] = [
  { value: "part-time", label: "Part-time" },
  { value: "zero-hours", label: "Zero-hours / flexible" },
  { value: "casual", label: "Casual / seasonal" },
  { value: "full-time", label: "Full-time" },
  { value: "self-employed", label: "Self-employed / freelance" },
  { value: "other", label: "Other" },
];

export function SbSetup() {
  const { updateSb, data, today } = useStore();
  const [step, setStep] = useState(1);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState({
    currency: "EUR",
    job: "",
    jobType: "part-time" as JobType,
    wage: "",
    workHours: 12,
    expenses: "300",
    goalTitle: "",
    goalTarget: "",
    goalSaved: "",
    goalDate: "",
    studyTarget: 15,
    sleep: 8,
    personal: 4,
    classDays: [] as number[],
    classStart: "09:00",
    classEnd: "15:00",
    examTitle: "",
    examDate: "",
  });
  const p = (x: Partial<typeof f>) => setF({ ...f, ...x });
  const hasER = data.setupDone && data.subjects.length > 0;

  const next = () => {
    setErr(null);
    if (step === 1) {
      if (f.job.trim() && parseAmount(f.wage, 1000) === null) return setErr("Enter your hourly pay (e.g. 8.50), or leave the job empty to skip.");
      return setStep(2);
    }
    if (step === 2) {
      if (parseAmount(f.expenses) === null) return setErr("Enter your usual monthly spending (a rough number is fine).");
      if (f.goalTitle.trim()) {
        const t = parseAmount(f.goalTarget);
        if (!t) return setErr("Enter a target amount for your savings goal, or clear its name to skip it.");
        if (f.goalSaved && parseAmount(f.goalSaved) === null) return setErr("Amount already saved must be a number.");
        if (f.goalDate && (!isValidISO(f.goalDate) || f.goalDate <= today)) return setErr("The goal date should be in the future.");
      }
      return setStep(3);
    }
    if (f.examTitle.trim() && (!isValidISO(f.examDate) || f.examDate < today)) return setErr("Pick a date for the exam, or clear its name to skip it.");
    if (f.classDays.length && f.classStart === f.classEnd) return setErr("Class start and end times can't be the same.");
    finish();
  };

  const finish = () => {
    updateSb((d: SbData) => {
      d.prefs.currency = f.currency;
      d.prefs.typicalWorkHours = f.workHours;
      d.prefs.monthlyExpenses = parseAmount(f.expenses) ?? 0;
      d.prefs.weeklyStudyTarget = f.studyTarget;
      d.prefs.sleepHours = f.sleep;
      d.prefs.personalHours = f.personal;
      if (f.job.trim()) d.jobs.push({ id: uid(), name: f.job.trim().slice(0, 60), rate: parseAmount(f.wage, 1000) ?? 0, type: f.jobType, color: JOB_COLORS[0], active: true });
      if (f.goalTitle.trim())
        d.goals.push({ id: uid(), title: f.goalTitle.trim().slice(0, 60), target: parseAmount(f.goalTarget) ?? 0, startAmount: parseAmount(f.goalSaved || "0") ?? 0, targetDate: f.goalDate, createdAt: today });
      for (const wd of f.classDays) d.commitments.push({ id: uid(), name: "Classes", kind: "class", weekday: wd, start: f.classStart, end: f.classEnd });
      if (f.examTitle.trim()) d.manualStudy.push({ id: uid(), title: f.examTitle.trim().slice(0, 80), date: f.examDate, kind: "exam", hours: 0 });
      d.setupDone = true;
    });
    go("sb");
  };

  return (
    <div className="min-h-screen bg-[var(--bg-F8FAFC)]">
      <div className="bg-[var(--bg-14213D)] text-white">
        <div className="max-w-[640px] mx-auto px-5 pt-6 pb-6 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <Logo size={16} product="Student Balance" />
            <a href="#/hub" className="text-sm text-[#CBD5E1] font-semibold min-h-11 flex items-center">
              All tools
            </a>
          </div>
          <div className="flex gap-1.5" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((s) => (
              <span key={s} className={`h-1.5 flex-1 rounded-full ${s <= step ? "bg-[#60A5FA]" : "bg-[#334155]"}`} />
            ))}
          </div>
          <h1 className="m-0 text-[26px] font-extrabold tracking-tight">{step === 1 ? "Your work and pay" : step === 2 ? "Your money" : "Your study week"}</h1>
          <p className="m-0 text-sm text-[#CBD5E1]">
            {step === 1 ? "Rough numbers are fine. You can change everything later." : step === 2 ? "Used for your forecasts until you start logging real spending." : "So we can check that work and study fit in your week."}
          </p>
        </div>
      </div>
      <main className="max-w-[640px] mx-auto px-5 py-5 flex flex-col gap-4 pb-16">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
          className="flex flex-col gap-4"
        >
          {step === 1 && (
            <Card className="p-4 flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="s-cur">Currency</Label>
                <select id="s-cur" className={selectCls} value={f.currency} onChange={(e) => p({ currency: e.target.value })}>
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="s-job">Where do you work? (optional)</Label>
                <input id="s-job" className={inputCls} maxLength={60} value={f.job} onChange={(e) => p({ job: e.target.value })} placeholder="e.g. Café on the corner" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="s-wage">Hourly pay (before tax)</Label>
                  <input id="s-wage" type="number" inputMode="decimal" min={0} step={0.01} className={inputCls} value={f.wage} onChange={(e) => p({ wage: e.target.value })} placeholder="8.50" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="s-type">Type of work</Label>
                  <select id="s-type" className={selectCls} value={f.jobType} onChange={(e) => p({ jobType: e.target.value as JobType })}>
                    {JOB_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">Typical work hours per week</span>
                <Stepper label="work hours per week" value={f.workHours} step={1} max={60} onChange={(v) => p({ workHours: v })} />
              </div>
            </Card>
          )}
          {step === 2 && (
            <>
              <Card className="p-4 flex flex-col gap-1.5">
                <Label htmlFor="s-exp">Roughly how much do you spend a month?</Label>
                <input id="s-exp" type="number" inputMode="decimal" min={0} step={1} className={inputCls} value={f.expenses} onChange={(e) => p({ expenses: e.target.value })} />
                <span className="text-xs text-[var(--tx-475569)]">Everything: food, transport, phone, going out, rent if you pay it.</span>
              </Card>
              <Card className="p-4 flex flex-col gap-3">
                <span className="text-sm font-bold">A savings goal (optional)</span>
                <input aria-label="Goal name" className={inputCls} maxLength={60} value={f.goalTitle} onChange={(e) => p({ goalTitle: e.target.value })} placeholder="e.g. New laptop, Driving lessons, Holiday" />
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="g-t">Target</Label>
                    <input id="g-t" type="number" inputMode="decimal" min={0} className={inputCls} value={f.goalTarget} onChange={(e) => p({ goalTarget: e.target.value })} placeholder="900" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="g-s">Saved so far</Label>
                    <input id="g-s" type="number" inputMode="decimal" min={0} className={inputCls} value={f.goalSaved} onChange={(e) => p({ goalSaved: e.target.value })} placeholder="0" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="g-d">By</Label>
                    <input id="g-d" type="date" min={today} className={inputCls} value={f.goalDate} onChange={(e) => p({ goalDate: e.target.value })} />
                  </div>
                </div>
              </Card>
            </>
          )}
          {step === 3 && (
            <>
              <Card className="p-4 flex flex-col gap-3">
                {[
                  ["Study hours you aim for each week", "studyTarget", 60, 1],
                  ["Sleep per night", "sleep", 12, 0.5],
                  ["Personal time per day (meals, travel, rest)", "personal", 12, 0.5],
                ].map(([label, key, max, step]) => (
                  <div key={key as string} className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold">{label}</span>
                    <Stepper label={label as string} value={f[key as "sleep"] as number} step={step as number} max={max as number} min={key === "sleep" ? 4 : 0} onChange={(v) => p({ [key as string]: v })} />
                  </div>
                ))}
              </Card>
              <Card className="p-4 flex flex-col gap-3">
                <span className="text-sm font-bold">Fixed classes (optional)</span>
                <div role="group" aria-label="Class days" className="grid grid-cols-7 gap-1">
                  {WEEKDAY_SHORT.map((w, i) => {
                    const on = f.classDays.includes(i);
                    return (
                      <button key={w} type="button" aria-pressed={on} onClick={() => p({ classDays: on ? f.classDays.filter((x) => x !== i) : [...f.classDays, i] })} className={`h-10 rounded-lg text-xs font-bold ${on ? "bg-[var(--bg-1D4ED8)] text-white" : "border border-[var(--bd-CBD5E1)]"}`}>
                        {w}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2 items-center text-sm">
                  <input aria-label="Classes start" type="time" className={inputCls} value={f.classStart} onChange={(e) => p({ classStart: e.target.value })} />
                  to
                  <input aria-label="Classes end" type="time" className={inputCls} value={f.classEnd} onChange={(e) => p({ classEnd: e.target.value })} />
                </div>
              </Card>
              {hasER ? (
                <Card className="p-4 text-sm text-[var(--tx-334155)]">Your exams come from Exam Rescue automatically.</Card>
              ) : (
                <Card className="p-4 flex flex-col gap-2">
                  <span className="text-sm font-bold">Next exam (optional)</span>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <input aria-label="Exam name" className={inputCls} maxLength={80} value={f.examTitle} onChange={(e) => p({ examTitle: e.target.value })} placeholder="e.g. Maths" />
                    <input aria-label="Exam date" type="date" min={today} className={inputCls} value={f.examDate} onChange={(e) => p({ examDate: e.target.value })} />
                  </div>
                </Card>
              )}
            </>
          )}
          {err && (
            <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
              {err}
            </p>
          )}
          <button type="submit" className="h-14 rounded-2xl bg-[var(--bg-1D4ED8)] text-white font-bold text-[17px]">
            {step < 3 ? "Next" : "See my dashboard"}
          </button>
          {step > 1 && (
            <button type="button" onClick={() => setStep(step - 1)} className="text-sm font-semibold text-[var(--tx-475569)] min-h-11">
              Back
            </button>
          )}
        </form>
      </main>
    </div>
  );
}
