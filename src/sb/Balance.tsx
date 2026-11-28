import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { uid } from "../lib/demo";
import { addDays, dayNum, dayShort, fmtShort, isValidISO, weekStart, WEEKDAY_NAMES } from "../lib/dates";
import { weekBalance } from "../lib/sb/engine";
import { Bar, Icon, Label, PageHeader, Segmented, Sheet, Toggle, inputCls } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { askConfirm } from "../components/Confirm";
import { useAcademic } from "./Academic";
import { Alert, Section, Stat, fmtHours, selectCls } from "./ui";
import { tx, bgc } from "../lib/theme";
import { Hero } from "../components/fx";
import { SbIcon } from "./SbShell";

const C = { work: "#1D4ED8", classes: "#0891B2", other: "#64748B", study: "#7C3AED", free: bgc("#E2E8F0") };

export function SbBalance() {
  const { sb, updateSb, today, studySource, studyLimitedDays, access, cwAccess, data, cw } = useStore();
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState<"commitment" | "study" | null>(null);
  const ws = addDays(weekStart(today), offset * 7);
  const w = useMemo(() => weekBalance(sb, ws, studySource), [sb, ws, studySource]);
  const academic = useAcademic();
  const t = w.totals;
  const statusColor = t.status === "overloaded" ? "#DC2626" : t.status === "tight" ? "#D97706" : "#16A34A";
  const clashes = w.days.filter((d) => d.conflict);
  const hasPlanners = (data.setupDone && (access?.kind === "trial" || access?.kind === "paid")) || (cw.setupDone && (cwAccess.kind === "trial" || cwAccess.kind === "paid"));
  const dayMax = Math.max(1, ...w.days.map((d) => d.usable));

  return (
    <>
      <PageHeader eyebrow="Work, classes, study and time for you" title="Work–study balance" right={<AppsLink />} />
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button aria-label="Previous week" onClick={() => setOffset(offset - 1)} className="w-11 h-11 flex items-center justify-center">
            {Icon.back(20)}
          </button>
          <span className="font-extrabold text-[15px]">Week of {fmtShort(ws)}</span>
          <button aria-label="Next week" onClick={() => setOffset(offset + 1)} className="w-11 h-11 flex items-center justify-center">
            {Icon.chevron(20)}
          </button>
        </div>

        <Hero
          kicker="This week"
          icon={SbIcon.balance(16)}
          value={t.status === "overloaded" ? "Overloaded" : t.status === "tight" ? "Tight" : "Balanced"}
          sub={`${fmtHours(t.committed)} of ${fmtHours(t.usable)} usable hours committed`}
          ring={{ pct: Math.min(100, t.pct), label: `${t.pct} percent of your usable time is committed`, caption: "time committed" }}
          stats={[
            { label: "Study", value: `${fmtHours(t.study)} / ${fmtHours(t.studyTarget)}` },
            { label: "Free time", value: fmtHours(Math.max(0, t.free)) },
          ]}
        />

        <div className="bg-[var(--bg-FFFFFF)] rounded-2xl p-4 flex flex-col gap-2 border-2" style={{ borderColor: statusColor + "66" }}>
          <span className="text-sm">
            <b style={{ color: tx(statusColor) }}>{t.status === "overloaded" ? "Overloaded." : t.status === "tight" ? "Tight." : "Balanced."}</b>{" "}
            {t.status === "overloaded"
              ? "You've committed more hours than you have once sleep and personal time are counted. Something will give: think about dropping a shift or moving study."
              : t.status === "tight"
                ? "It fits, but there's little slack for travel, rest or surprises."
                : "Work, classes and study fit, with time left for yourself."}
          </span>
          <span className="text-sm">
            {t.targetRealistic ? (
              <>
                Your {fmtHours(t.studyTarget)} study target is realistic: <b>{fmtHours(t.studyRoom)}</b> are free for study after work and classes.
              </>
            ) : (
              <>
                Your {fmtHours(t.studyTarget)} study target <b>doesn't fit</b>: only {fmtHours(t.studyRoom)} are free after work and classes.
              </>
            )}
          </span>
          <span className="text-xs text-[var(--tx-475569)]">
            Usable hours = 24h − {sb.prefs.sleepHours}h sleep − {sb.prefs.personalHours}h personal time each day. Change these in Settings.
          </span>
        </div>

        {clashes.length > 0 && (
          <Alert level="red">
            Work–study clash on {clashes.map((d) => `${dayShort(d.date)} ${dayNum(d.date)}`).join(", ")}: planned study is more than the time left after shifts and classes.
            {!sb.prefs.syncStudyPlans && hasPlanners ? " Turn on “Plan study around my shifts” below to fix it." : ""}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr] items-start">
          <Section title="Day by day">
            <div className="flex flex-wrap gap-3 text-[11px] text-[var(--tx-475569)]">
              {[
                ["Work", C.work],
                ["Classes", C.classes],
                ["Other", C.other],
                ["Study", C.study],
                ["Free", C.free],
              ].map(([l, c]) => (
                <span key={l} className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c }} /> {l}
                </span>
              ))}
            </div>
            <ul className="list-none m-0 p-0 flex flex-col gap-2">
              {w.days.map((d) => {
                const free = Math.max(0, d.usable - d.committed);
                const seg = (h: number, c: string) => (h > 0 ? <div style={{ width: `${(h / dayMax) * 100}%`, background: c }} className="h-full" /> : null);
                return (
                  <li key={d.date} className={`flex flex-col gap-1 rounded-xl p-2 ${d.conflict ? "bg-[var(--bg-FEF2F2)]" : ""}`}>
                    <div className="flex justify-between text-xs">
                      <b className={d.date === today ? "text-[var(--tx-1D4ED8)]" : ""}>
                        {dayShort(d.date)} {dayNum(d.date)}
                      </b>
                      <span className="text-[var(--tx-475569)]">
                        {d.work ? `work ${fmtHours(d.work)} · ` : ""}
                        {d.classes ? `classes ${fmtHours(d.classes)} · ` : ""}
                        {d.study ? `study ${fmtHours(d.study)} · ` : ""}
                        {d.conflict ? <b className="text-[var(--tx-B91C1C)]">only {fmtHours(d.studyCap)} fits for study</b> : `${fmtHours(free)} free`}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[var(--bg-F1F5F9)] overflow-hidden flex" aria-hidden="true">
                      {seg(d.work, C.work)}
                      {seg(d.classes, C.classes)}
                      {seg(d.other, C.other)}
                      {seg(d.study, C.study)}
                      {seg(free, C.free)}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Section>

          <div className="flex flex-col gap-4">
            <Section title="Plan study around my shifts">
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm">
                  Exam Rescue and Coursework Command won't plan more study on a day than fits after your shifts and classes.
                  {!hasPlanners && <span className="block text-xs text-[var(--tx-475569)] mt-1">Works once you use Exam Rescue or Coursework Command.</span>}
                </span>
                <Toggle on={sb.prefs.syncStudyPlans} onChange={(v) => updateSb((d) => void (d.prefs.syncStudyPlans = v))} label="Plan study around my shifts" />
              </div>
              <p className="m-0 text-xs text-[var(--tx-475569)]">
                Good to know: those planners work in hours per day, not exact clock times. This limits each day's total study hours. It can't stop a session being done at the same time of day as a shift. Your plans aren't deleted: they re-plan into the hours you have, and you'll see a note in each tool.
              </p>
              {sb.prefs.syncStudyPlans && studyLimitedDays.length > 0 && (
                <p className="m-0 text-xs font-semibold text-[var(--tx-1E3A8A)]">Study limited by work on {studyLimitedDays.map((d) => `${dayShort(d)} ${dayNum(d)}`).join(", ")} (next 2 weeks).</p>
              )}
            </Section>

            <Section title="Study this week">
              {academic.erOn && (
                <div className="flex flex-col gap-1 text-sm">
                  <span className="flex justify-between">
                    <b>Exam Rescue revision</b>
                    <span className="text-[var(--tx-475569)]">
                      {fmtHours(academic.doneRevision)} done / {fmtHours(academic.plannedRevision)} planned
                    </span>
                  </span>
                  <Bar pct={academic.plannedRevision ? (academic.doneRevision / (academic.plannedRevision + academic.doneRevision)) * 100 : 0} color={C.study} />
                </div>
              )}
              {academic.cwOn && (
                <div className="flex flex-col gap-1 text-sm">
                  <span className="flex justify-between">
                    <b>Coursework</b>
                    <span className="text-[var(--tx-475569)]">
                      {fmtHours(academic.doneCw)} done / {fmtHours(academic.plannedCw)} planned
                    </span>
                  </span>
                  <Bar pct={academic.plannedCw ? (academic.doneCw / (academic.plannedCw + academic.doneCw)) * 100 : 0} color={C.study} />
                </div>
              )}
              {academic.note && <p className="m-0 text-xs text-[var(--tx-475569)]">{academic.note}</p>}
              <ul className="list-none m-0 p-0 flex flex-col gap-1 text-sm">
                {academic.items.slice(0, 6).map((x, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="w-14 shrink-0 text-xs font-bold text-[var(--tx-1D4ED8)]">{fmtShort(x.date)}</span>
                    <a href={x.href} className="truncate no-underline text-[var(--tx-0F172A)]">
                      {x.text}
                    </a>
                  </li>
                ))}
              </ul>
              <button onClick={() => setAdding("study")} className="self-start text-[13px] font-bold text-[var(--tx-1D4ED8)] min-h-9">
                + Add an exam, deadline or study time
              </button>
            </Section>

            <Section
              title="Fixed commitments"
              right={
                <button onClick={() => setAdding("commitment")} className="text-[13px] font-bold text-[var(--tx-1D4ED8)]">
                  + Add
                </button>
              }
            >
              {sb.commitments.length === 0 && <p className="m-0 text-sm text-[var(--tx-475569)]">Add lessons, lectures, training or anything else you do every week.</p>}
              {[...sb.commitments]
                .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
                .map((c) => (
                  <div key={c.id} className="flex items-center gap-2 text-sm">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.kind === "class" ? C.classes : C.other }} />
                    <span className="flex-1">
                      <b>{WEEKDAY_NAMES[c.weekday].slice(0, 3)}</b> {c.start}–{c.end} · {c.name}
                    </span>
                    <button
                      aria-label={`Remove ${c.name} on ${WEEKDAY_NAMES[c.weekday]}`}
                      onClick={async () => {
                        if (await askConfirm(`Remove ${c.name} on ${WEEKDAY_NAMES[c.weekday]}?`, "Remove")) updateSb((d) => void (d.commitments = d.commitments.filter((x) => x.id !== c.id)));
                      }}
                      className="text-[var(--tx-94A3B8)] hover:text-[var(--tx-B91C1C)]"
                    >
                      {Icon.trash(16)}
                    </button>
                  </div>
                ))}
            </Section>
          </div>
        </div>
      </div>
      <CommitmentSheet open={adding === "commitment"} onClose={() => setAdding(null)} />
      <StudySheet open={adding === "study"} onClose={() => setAdding(null)} />
    </>
  );
}

function CommitmentSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { updateSb } = useStore();
  const [c, setC] = useState({ name: "", kind: "class" as "class" | "other", days: [] as number[], start: "09:00", end: "15:00" });
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    if (!c.name.trim()) return setErr("Name it, e.g. Lessons or Football training.");
    if (!c.days.length) return setErr("Pick at least one day.");
    if (c.start === c.end) return setErr("Start and end can't be the same.");
    updateSb((d) => {
      for (const wd of c.days) d.commitments.push({ id: uid(), name: c.name.trim().slice(0, 60), kind: c.kind, weekday: wd, start: c.start, end: c.end });
    });
    setC({ name: "", kind: "class", days: [], start: "09:00", end: "15:00" });
    setErr(null);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Add a weekly commitment">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <input aria-label="Name" className={inputCls} maxLength={60} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="e.g. Lessons, Lectures, Training" />
        <Segmented<"class" | "other"> label="Kind" value={c.kind} onChange={(v) => setC({ ...c, kind: v })} options={[{ value: "class", label: "Class / lecture" }, { value: "other", label: "Other commitment" }]} />
        <div role="group" aria-label="Days" className="grid grid-cols-7 gap-1">
          {WEEKDAY_NAMES.map((n, i) => {
            const on = c.days.includes(i);
            return (
              <button key={n} type="button" aria-pressed={on} onClick={() => setC({ ...c, days: on ? c.days.filter((x) => x !== i) : [...c.days, i] })} className={`h-10 rounded-lg text-xs font-bold ${on ? "bg-[var(--bg-1D4ED8)] text-white" : "border border-[var(--bd-CBD5E1)]"}`}>
                {n.slice(0, 3)}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 items-center text-sm">
          <input aria-label="Start" type="time" className={inputCls} value={c.start} onChange={(e) => setC({ ...c, start: e.target.value })} />
          to
          <input aria-label="End" type="time" className={inputCls} value={c.end} onChange={(e) => setC({ ...c, end: e.target.value })} />
        </div>
        {err && (
          <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
            {err}
          </p>
        )}
        <button type="submit" className="h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold">
          Add
        </button>
      </form>
    </Sheet>
  );
}

function StudySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { updateSb, today, sb } = useStore();
  const [s, setS] = useState({ title: "", date: today, kind: "exam" as "exam" | "deadline" | "study", hours: 2 });
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    if (!s.title.trim()) return setErr("Give it a name.");
    if (!isValidISO(s.date)) return setErr("Pick a date.");
    updateSb((d) => void d.manualStudy.push({ id: uid(), title: s.title.trim().slice(0, 80), date: s.date, kind: s.kind, hours: s.kind === "study" ? Math.max(0.5, Math.min(16, s.hours)) : 0 }));
    setS({ title: "", date: today, kind: "exam", hours: 2 });
    setErr(null);
    onClose();
  };
  const mine = sb.manualStudy.filter((m) => m.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Sheet open={open} onClose={onClose} title="Exams, deadlines and study time">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <Segmented<"exam" | "deadline" | "study"> label="Type" value={s.kind} onChange={(v) => setS({ ...s, kind: v })} options={[{ value: "exam", label: "Exam" }, { value: "deadline", label: "Deadline" }, { value: "study", label: "Study time" }]} />
        <input aria-label="Name" className={inputCls} maxLength={80} value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} placeholder={s.kind === "study" ? "e.g. Biology revision" : "e.g. Biology paper 1"} />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ms-date">Date</Label>
            <input id="ms-date" type="date" className={inputCls} value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} />
          </div>
          {s.kind === "study" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ms-h">Hours</Label>
              <select id="ms-h" className={selectCls} value={s.hours} onChange={(e) => setS({ ...s, hours: Number(e.target.value) })}>
                {[0.5, 1, 1.5, 2, 3, 4, 5, 6].map((h) => (
                  <option key={h} value={h}>
                    {fmtHours(h)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {err && (
          <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
            {err}
          </p>
        )}
        <button type="submit" className="h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold">
          Add
        </button>
        {mine.length > 0 && (
          <ul className="list-none m-0 p-0 flex flex-col gap-1 text-sm border-t border-[var(--bd-E2E8F0)] pt-3">
            {mine.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <span className="w-14 text-xs font-bold text-[var(--tx-475569)]">{fmtShort(m.date)}</span>
                <span className="flex-1 truncate">
                  {m.title}
                  {m.hours ? ` · ${fmtHours(m.hours)}` : ""}
                </span>
                <button type="button" aria-label={`Remove ${m.title}`} onClick={() => updateSb((d) => void (d.manualStudy = d.manualStudy.filter((x) => x.id !== m.id)))} className="text-[var(--tx-94A3B8)] hover:text-[var(--tx-B91C1C)]">
                  {Icon.trash(16)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>
    </Sheet>
  );
}
