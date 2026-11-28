import { useState } from "react";
import { useStore } from "../lib/store";
import { WEEKDAY_NAMES, fmtShort, isValidISO } from "../lib/dates";
import { Card, Label, PageHeader, Range, Stepper, Toggle, inputCls } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { askConfirm } from "../components/Confirm";
import { toCsv } from "./actions";
import { emptyCw } from "../lib/cw/types";
import { go } from "../lib/router";
import { AppearanceRow } from "../components/fx";
import { InstallApp } from "../components/InstallApp";

export function CwSettings() {
  const { cw, updateCw, data, today, sharing } = useStore();
  const [exDate, setExDate] = useState("");
  const [exHours, setExHours] = useState(0);
  const erReady = data.setupDone && data.subjects.some((s) => s.examDate >= today);
  const exceptions = Object.entries(cw.exceptions).filter(([d]) => d >= today).sort();

  const exportCsv = () => {
    const blob = new Blob([toCsv(cw)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `coursework-command-${today}.csv`;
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
          <h2 className="m-0 text-[19px] font-extrabold tracking-tight">Study time</h2>
          {erReady && (
            <div className="flex items-start justify-between gap-3">
              <span className="text-sm">
                <b>Share time with Exam Rescue</b>
                <span className="block text-xs text-[var(--tx-475569)]">Use one set of study hours. Required revision keeps its time; coursework fits around it, so nothing is double-booked.</span>
              </span>
              <Toggle on={cw.prefs.shareWithExamRescue} onChange={(v) => updateCw((d) => void (d.prefs.shareWithExamRescue = v))} label="Share time with Exam Rescue" />
            </div>
          )}
          {sharing ? (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-7 gap-1 text-center">
                {data.weekly.map((h, i) => (
                  <div key={i} className="rounded-lg bg-[var(--bg-F1F5F9)] py-2">
                    <div className="text-[11px] text-[var(--tx-475569)] font-semibold">{WEEKDAY_NAMES[i].slice(0, 3)}</div>
                    <div className="font-extrabold">{h}h</div>
                  </div>
                ))}
              </div>
              <p className="m-0 text-xs text-[var(--tx-475569)]">These are your Exam Rescue study hours. Change them in Exam Rescue and both plans update.</p>
              <button onClick={() => go("setup/time")} className="self-start h-10 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm">
                Change study hours in Exam Rescue
              </button>
            </div>
          ) : (
            <>
              <p className="m-0 text-xs text-[var(--tx-475569)]">Hours you can spend on coursework each day.</p>
              {WEEKDAY_NAMES.map((name, i) => (
                <div key={name} className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{name}</span>
                  <Stepper label={`hours on ${name}`} value={cw.weekly[i]} max={16} onChange={(v) => updateCw((d) => void (d.weekly[i] = v))} />
                </div>
              ))}
              <div className="border-t border-[var(--bd-E2E8F0)] pt-3 flex flex-col gap-2">
                <Label>Days off or different hours</Label>
                {exceptions.map(([d, h]) => (
                  <div key={d} className="flex justify-between items-center text-sm">
                    <span>
                      {fmtShort(d)}: <b>{h ? `${h}h` : "day off"}</b>
                    </span>
                    <button onClick={() => updateCw((x) => void delete x.exceptions[d])} className="text-[var(--tx-B91C1C)] text-sm font-semibold min-h-9">
                      Remove
                    </button>
                  </div>
                ))}
                <div className="flex gap-2 items-center flex-wrap">
                  <input aria-label="Date" type="date" min={today} className={inputCls.replace("w-full", "w-auto")} value={exDate} onChange={(e) => setExDate(e.target.value)} />
                  <Stepper label="hours that day" value={exHours} max={16} onChange={setExHours} />
                  <button
                    disabled={!isValidISO(exDate) || exDate < today}
                    onClick={() => {
                      updateCw((d) => void (d.exceptions[exDate] = exHours));
                      setExDate("");
                    }}
                    className="h-10 px-4 rounded-xl bg-[var(--bg-14213D)] text-white font-bold text-sm disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </div>
            </>
          )}
          {sharing && (
            <div className="border-t border-[var(--bd-E2E8F0)] pt-3 flex flex-col gap-2">
              <span className="text-sm">
                <b>When exams and coursework clash</b>
                <span className="block text-xs text-[var(--tx-475569)]">If a deadline won't fit in your spare time, coursework can use up to this much of a day. Exam Rescue re-plans around it and warns you if revision gets tight.</span>
              </span>
              <div className="flex items-center gap-3">
                <Range
                  min={0}
                  max={90}
                  step={10}
                  label="Share of a day coursework may use"
                  value={Math.round((cw.prefs.crunchShare ?? 0.5) * 100)}
                  onChange={(v) => updateCw((d) => void (d.prefs.crunchShare = v / 100))}
                  className="flex-1"
                />
                <b className="w-20 text-right text-sm">{Math.round((cw.prefs.crunchShare ?? 0.5) * 100)}% of a day</b>
              </div>
            </div>
          )}
          <div className="border-t border-[var(--bd-E2E8F0)] pt-3 flex items-center justify-between gap-3">
            <span className="text-sm">
              <b>Most hours on one assignment per day</b>
              <span className="block text-xs text-[var(--tx-475569)]">Keeps days varied. Ignored when a deadline is at risk.</span>
            </span>
            <Stepper label="max hours per assignment per day" value={cw.prefs.maxPerDay} min={1} max={10} onChange={(v) => updateCw((d) => void (d.prefs.maxPerDay = v))} />
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-4 flex flex-col gap-2 text-sm text-[var(--tx-334155)] leading-relaxed">
            <h2 className="m-0 text-[19px] font-extrabold tracking-tight text-[var(--tx-0F172A)]">How your plan works</h2>
            <p className="m-0">Each assignment is split into tasks. The plan aims to finish everything the day before it's due, works through tasks in order, and only starts a task once the steps it depends on are done.</p>
            <p className="m-0">Every day's time is shared out by urgency. If an assignment won't make its deadline otherwise, it gets the time first. The rest get a steady daily share, so big projects move forward from the start.</p>
            <p className="m-0">Priority combines how close the deadline is (35%), how much of your free time the work needs (35%), how important you said it is (15%) and how far behind you are (15%).</p>
            <p className="m-0">With Exam Rescue, both plans share your study hours. Coursework uses spare time first; if a deadline still won't fit, it can use part of your revision time, and Exam Rescue warns you if that leaves revision short. No hour is ever booked twice.</p>
            <p className="m-0">Tick off tasks or log time and the plan updates straight away.</p>
          </Card>
          <Card className="p-4 flex flex-col gap-2.5">
            <h2 className="m-0 text-[19px] font-extrabold tracking-tight">Account & data</h2>
            <a href="#/hub" className="h-10 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm flex items-center no-underline text-[var(--tx-0F172A)] self-start">
              Account, billing and other tools
            </a>
            <button onClick={exportCsv} className="h-10 px-4 rounded-xl border border-[var(--bd-CBD5E1)] font-bold text-sm self-start">
              Export to CSV
            </button>
            <button
              onClick={async () => {
                if (!(await askConfirm("Delete all Coursework Command assignments, tasks and logs? Exam Rescue isn't affected. This can't be undone.", "Delete everything"))) return;
                updateCw(() => emptyCw());
                go("cc");
              }}
              className="h-10 px-4 rounded-xl border border-[var(--bd-FECACA)] text-[var(--tx-B91C1C)] font-bold text-sm self-start"
            >
              Clear all coursework data
            </button>
          </Card>
        </div>
      </div>
    </>
  );
}
