// Interactive "try it" previews for the sign-up page. Example data only: nothing here is saved.
import { useState, type ReactNode } from "react";
import { Icon } from "../../components/ui";

export type PreviewProduct = "exam-rescue" | "coursework" | "balance";

// ---------------------------------------------------------------- shared bits

function Frame({ title, sub, hint, accent, children }: { title: string; sub: ReactNode; hint: string; accent: string; children: ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div aria-hidden="true" className="absolute -inset-8 rounded-[48px] blur-3xl opacity-35" style={{ background: accent }} />
      <div className="relative rounded-[30px] border border-white/10 bg-[#0F1D3D]/80 p-2 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)] backdrop-blur">
        <div className="flex items-center justify-between px-3 pt-1.5 pb-2.5">
          <span className="flex gap-1.5" aria-hidden="true">
            <i className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <i className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <i className="h-2.5 w-2.5 rounded-full bg-white/20" />
          </span>
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#CBD5E1]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: accent }} />
              <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: accent }} />
            </span>
            {hint}
          </span>
        </div>
        <div className="rounded-[24px] bg-[#F8FAFC] p-4 text-[#0F172A] sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <p className="m-0 text-[18px] font-extrabold">{title}</p>
            <p className="m-0 text-right text-[12px] font-semibold text-[#64748B]">{sub}</p>
          </div>
          <div className="mt-4 flex flex-col gap-2.5">{children}</div>
        </div>
      </div>
      <p className="relative m-0 mt-3 text-center text-[11px] text-[#94A3B8]">Example data. Try it, nothing is saved.</p>
    </div>
  );
}

type Tone = "red" | "amber" | "green" | "blue" | "grey" | "purple";
const TONES: Record<Tone, string> = {
  red: "bg-[#FEE2E2] text-[#991B1B]",
  amber: "bg-[#FEF3C7] text-[#92400E]",
  green: "bg-[#DCFCE7] text-[#166534]",
  blue: "bg-[#DBEAFE] text-[#1E40AF]",
  grey: "bg-[#E2E8F0] text-[#334155]",
  purple: "bg-[#F3E8FF] text-[#6B21A8]",
};
const Chip = ({ children, tone }: { children: ReactNode; tone: Tone }) => (
  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors ${TONES[tone]}`}>{children}</span>
);

const Bar = ({ pct, color, h = "h-2" }: { pct: number; color: string; h?: string }) => (
  <div className={`${h} w-full overflow-hidden rounded-full bg-[#E2E8F0]`}>
    <div className="h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
  </div>
);

function Tick({ on, color = "#22C55E" }: { on: boolean; color?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-white transition-all ${on ? "scale-100 border-transparent" : "border-[#CBD5E1]"}`}
      style={on ? { background: color } : undefined}
    >
      {on && Icon.check(12)}
    </span>
  );
}

// ---------------------------------------------------------------- Exam Rescue

const ER_SESSIONS = [
  { id: "chem", s: "Chemistry", t: "Organic reactions", m: 45, chip: { t: "Exam in 9 days", tone: "red" as Tone } },
  { id: "maths", s: "Maths", t: "Integration by parts", m: 40, chip: { t: "Weak topic", tone: "amber" as Tone } },
  { id: "eng", s: "English", t: "Past paper: section B", m: 25, chip: { t: "Practice", tone: "blue" as Tone } },
  { id: "bio", s: "Biology", t: "Quick review: cells", m: 20, chip: { t: "Review", tone: "purple" as Tone } },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function ExamRescuePreview() {
  const [done, setDone] = useState<Record<string, boolean>>({ chem: true });
  const [missed, setMissed] = useState(false);
  const left = ER_SESSIONS.filter((x) => !done[x.id]);
  const doneCount = ER_SESSIONS.length - left.length;
  const minsLeft = left.reduce((a, x) => a + x.m, 0);
  const ready = 52 + doneCount * 6;
  // study minutes per day this week; "missed today" moves today's unfinished work onto the next days
  const base = [95, 130, 110, 120, 90, 60, 40];
  const week = missed ? base.map((v, i) => (i === 1 ? 130 - minsLeft : i === 2 ? v + Math.ceil(minsLeft * 0.6) : i === 3 ? v + Math.floor(minsLeft * 0.4) : v)) : base;
  const max = Math.max(...week, 160);

  return (
    <Frame title="Today" sub={missed ? "Plan updated" : `${doneCount} of ${ER_SESSIONS.length} done · ${minsLeft} min left`} hint="Tap a session to tick it off" accent="#3B82F6">
      {missed && (
        <div role="status" className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[12px] leading-snug text-[#1E3A8A]">
          <b>Re-planned.</b> {left.length ? `${left.length} session${left.length > 1 ? "s" : ""} moved to Wed and Thu.` : "Nothing left to move."} Every exam is still covered.
        </div>
      )}
      {ER_SESSIONS.map((x) => {
        const on = !!done[x.id];
        const moved = missed && !on;
        return (
          <button
            key={x.id}
            type="button"
            aria-pressed={on}
            onClick={() => setDone({ ...done, [x.id]: !on })}
            className={`flex w-full items-center gap-3 rounded-2xl border bg-white px-3.5 py-3 text-left transition hover:border-[#93C5FD] hover:shadow-sm active:scale-[0.99] ${moved ? "border-dashed border-[#BFDBFE] opacity-70" : "border-[#E2E8F0]"}`}
          >
            <Tick on={on} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className={`text-[14px] font-bold ${on ? "text-[#94A3B8] line-through" : ""}`}>{x.s}</span>
                {moved ? <Chip tone="blue">Moved to Wed</Chip> : <Chip tone={x.chip.tone}>{x.chip.t}</Chip>}
              </span>
              <span className="mt-0.5 block text-[12px] text-[#64748B]">
                {x.t} · {x.m} min
              </span>
            </span>
          </button>
        );
      })}

      <div className="rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3">
        <div className="flex items-center justify-between">
          <p className="m-0 text-[12px] font-semibold text-[#64748B]">This week</p>
          <p className="m-0 text-[12px] font-bold text-[#1D4ED8]">Ready for exams: {ready}%</p>
        </div>
        <div className="mt-2.5 flex h-16 items-end gap-2" aria-hidden="true">
          {week.map((v, i) => (
            <div key={DAYS[i]} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-md transition-[height] duration-500" style={{ height: `${(v / max) * 52}px`, background: i === 1 ? "#2563EB" : "#BFDBFE" }} />
              <span className={`text-[9px] font-semibold ${i === 1 ? "text-[#1D4ED8]" : "text-[#94A3B8]"}`}>{i === 1 ? "Today" : DAYS[i]}</span>
            </div>
          ))}
        </div>
        <div className="mt-2.5">
          <Bar pct={ready} color="#3B82F6" />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setMissed(!missed)}
        className="h-10 rounded-xl border border-[#CBD5E1] bg-white text-[13px] font-semibold text-[#334155] hover:bg-[#F1F5F9]"
      >
        {missed ? "Undo" : "I can't study today: re-plan"}
      </button>
    </Frame>
  );
}

// ---------------------------------------------------------------- Coursework Command

const CW = [
  { id: "lab", n: "Physics lab report", due: "Due Friday", days: 4, steps: ["Collect data", "Draw graphs", "Write up results", "Conclusion & references"], start: 1 },
  { id: "essay", n: "History essay", due: "Due in 6 days", days: 6, steps: ["Pick question", "Research sources", "Plan essay", "First draft", "Edit & submit"], start: 3 },
  { id: "art", n: "Art portfolio", due: "Due in 3 weeks", days: 21, steps: ["Theme & mood board", "Sketches", "Final piece 1", "Final piece 2", "Artist statement"], start: 1 },
];

function cwStatus(pct: number, days: number): { t: string; tone: Tone } {
  if (pct >= 100) return { t: "Done", tone: "green" };
  const expected = days <= 4 ? 60 : days <= 7 ? 45 : 15;
  if (pct >= expected) return { t: "On track", tone: "green" };
  if (pct >= expected - 25) return { t: "Getting tight", tone: "amber" };
  return { t: "At risk", tone: "red" };
}

function CourseworkPreview() {
  const [doneSteps, setDoneSteps] = useState<Record<string, number[]>>(() => Object.fromEntries(CW.map((a) => [a.id, a.steps.slice(0, a.start).map((_, i) => i)])));
  const [open, setOpen] = useState("lab");
  const toggle = (id: string, i: number) => {
    const cur = doneSteps[id];
    setDoneSteps({ ...doneSteps, [id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] });
  };
  const next = CW.map((a) => ({ a, i: a.steps.findIndex((_, i) => !doneSteps[a.id].includes(i)) }))
    .filter((x) => x.i >= 0)
    .sort((x, y) => x.a.days - y.a.days)[0];
  const active = CW.filter((a) => doneSteps[a.id].length < a.steps.length).length;

  return (
    <Frame title="Coursework" sub={`${active} active · 1 due this week`} hint="Open an assignment, tick its steps" accent="#F59E0B">
      {CW.map((a) => {
        const d = doneSteps[a.id];
        const pct = Math.round((d.length / a.steps.length) * 100);
        const st = cwStatus(pct, a.days);
        const isOpen = open === a.id;
        return (
          <div key={a.id} className={`rounded-2xl border bg-white transition ${isOpen ? "border-[#FCD34D] shadow-sm" : "border-[#E2E8F0]"}`}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : a.id)} className="w-full px-3.5 py-3 text-left">
              <span className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold">{a.n}</span>
                <Chip tone={st.tone}>{st.t}</Chip>
              </span>
              <span className="mt-0.5 block text-[12px] text-[#64748B]">
                {a.due} · {d.length} of {a.steps.length} steps
              </span>
              <span className="mt-2 block">
                <Bar pct={pct} color="#F59E0B" />
              </span>
            </button>
            {isOpen && (
              <ul className="m-0 flex list-none flex-col gap-1 border-t border-[#F1F5F9] px-2 py-2">
                {a.steps.map((s, i) => {
                  const on = d.includes(i);
                  return (
                    <li key={s}>
                      <button type="button" aria-pressed={on} onClick={() => toggle(a.id, i)} className="flex w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left hover:bg-[#FFFBEB]">
                        <Tick on={on} color="#F59E0B" />
                        <span className={`text-[13px] ${on ? "text-[#94A3B8] line-through" : "font-medium"}`}>{s}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      <div className="rounded-2xl bg-[#FFFBEB] px-3.5 py-2.5 text-[12px] font-semibold text-[#92400E]" role="status">
        {next ? (
          <>
            Next up: {next.a.n} · {next.a.steps[next.i]}
          </>
        ) : (
          "Everything's done. Nice work!"
        )}
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- Student Balance

const RATES = [7, 8.5, 10];

function BalancePreview() {
  const [hours, setHours] = useState(18);
  const [rate, setRate] = useState(8.5);
  const [nights, setNights] = useState(1);
  const nightHours = Math.min(nights * 6, hours);
  const pay = hours * rate + nightHours * rate * 0.25;
  // weekly load against usable time (waking hours minus meals, travel and rest)
  const classes = 24;
  const study = 14;
  const usable = 70;
  const load = classes + study + hours;
  const ratio = load / usable;
  const status = ratio <= 0.85 ? { t: "Balanced", tone: "green" as Tone } : ratio <= 1 ? { t: "Tight", tone: "amber" as Tone } : { t: "Overloaded", tone: "red" as Tone };
  const free = Math.max(0, usable - load);
  const save = pay * 0.3;
  const weeks = Math.max(1, Math.ceil((500 - 340) / Math.max(save, 1)));
  const seg = (h: number) => `${(h / Math.max(usable, load)) * 100}%`;

  return (
    <Frame title="This week" sub="Mon – Sun" hint="Drag the slider, change your rate" accent="#22C55E">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3">
        <div className="flex items-center justify-between">
          <p className="m-0 text-[12px] font-semibold text-[#64748B]">Pay this week</p>
          <Chip tone={status.tone}>{status.t}</Chip>
        </div>
        <p className="m-0 mt-1 text-[30px] font-extrabold tracking-tight tabular-nums">€{pay.toFixed(2)}</p>
        <p className="m-0 text-[12px] text-[#64748B]">
          {hours}h worked{nightHours ? ` · ${nightHours}h at night rate (+25%)` : ""}
        </p>

        <label className="mt-3 block">
          <span className="flex justify-between text-[12px] font-semibold text-[#334155]">
            <span>Shift hours this week</span>
            <span className="tabular-nums">{hours}h</span>
          </span>
          <input
            type="range"
            min={0}
            max={40}
            step={1}
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="mt-1.5 w-full accent-[#22C55E]"
            aria-label="Shift hours this week"
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-semibold text-[#334155]">Rate</span>
          {RATES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={rate === r}
              onClick={() => setRate(r)}
              className={`h-8 rounded-full px-3 text-[12px] font-bold transition ${rate === r ? "bg-[#166534] text-white" : "border border-[#CBD5E1] bg-white text-[#334155]"}`}
            >
              €{r.toFixed(2)}/h
            </button>
          ))}
          <button
            type="button"
            aria-pressed={nights > 0}
            onClick={() => setNights(nights ? 0 : 1)}
            className={`h-8 rounded-full px-3 text-[12px] font-bold transition ${nights ? "bg-[#6B21A8] text-white" : "border border-[#CBD5E1] bg-white text-[#334155]"}`}
          >
            Night shift
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3">
        <div className="flex items-center justify-between">
          <p className="m-0 text-[12px] font-semibold text-[#64748B]">Your week</p>
          <p className="m-0 text-[12px] font-bold text-[#334155]">{free > 0 ? `${free}h free` : "No free time left"}</p>
        </div>
        <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]" aria-hidden="true">
          <span className="transition-[width] duration-300" style={{ width: seg(hours), background: "#22C55E" }} />
          <span className="transition-[width] duration-300" style={{ width: seg(classes), background: "#3B82F6" }} />
          <span className="transition-[width] duration-300" style={{ width: seg(study), background: ratio > 1 ? "#EF4444" : "#A855F7" }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-[#475569]">
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#22C55E]" />Work {hours}h</span>
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#3B82F6]" />Classes {classes}h</span>
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full" style={{ background: ratio > 1 ? "#EF4444" : "#A855F7" }} />Study {study}h</span>
        </div>
        {ratio > 1 && (
          <p role="status" className="m-0 mt-2 rounded-xl bg-[#FEF2F2] px-3 py-2 text-[12px] font-semibold text-[#991B1B]">
            Work is eating your study time. Try {Math.max(0, usable - classes - study)}h or fewer.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3">
        <div className="flex items-center justify-between">
          <p className="m-0 text-[14px] font-bold">Driving lessons fund</p>
          <p className="m-0 text-[12px] font-semibold text-[#64748B]">€340 / €500</p>
        </div>
        <div className="mt-2">
          <Bar pct={68} color="#22C55E" />
        </div>
        <p className="m-0 mt-2 text-[12px] text-[#475569]">
          {hours ? (
            <>
              Saving 30% of this week's pay: goal reached in <b className="text-[#166534]">{weeks} week{weeks > 1 ? "s" : ""}</b>
            </>
          ) : (
            "No shifts this week, so no savings."
          )}
        </p>
      </div>
    </Frame>
  );
}

export function Preview({ product }: { product: PreviewProduct }) {
  // key resets the demo when switching tools
  if (product === "coursework") return <CourseworkPreview key="cw" />;
  if (product === "balance") return <BalancePreview key="sb" />;
  return <ExamRescuePreview key="er" />;
}
