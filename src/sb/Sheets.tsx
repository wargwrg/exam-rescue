// Add/edit forms for Student Balance (shown as bottom sheets on phones, dialogs on laptops).
import { useState } from "react";
import { useStore } from "../lib/store";
import { uid } from "../lib/demo";
import { isValidISO } from "../lib/dates";
import { calcShift } from "../lib/sb/engine";
import { CATEGORIES, type Category, type Expense, type Frequency, type Job, type JobType, type PayMethod, type Shift, type ShiftStatus } from "../lib/sb/types";
import { Label, Segmented, Sheet, Toggle, inputCls } from "../components/ui";
import { askConfirm } from "../components/Confirm";
import { addShifts, deleteGoal, deleteJob, isDuplicatePayment, JOB_COLORS, validateShift } from "./actions";
import { fmtHours, parseAmount, selectCls, textareaCls, useMoney } from "./ui";
import { JOB_TYPES } from "./Setup";

function Err({ msg }: { msg: string | null }) {
  return msg ? (
    <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] font-semibold">
      {msg}
    </p>
  ) : null;
}
function SaveRow({ onDelete, label = "Save" }: { onDelete?: () => void; label?: string }) {
  return (
    <div className="flex gap-2">
      {onDelete && (
        <button type="button" onClick={onDelete} className="h-12 px-4 rounded-xl border border-[var(--bd-FECACA)] text-[var(--tx-B91C1C)] font-bold">
          Delete
        </button>
      )}
      <button type="submit" className="flex-1 h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold">
        {label}
      </button>
    </div>
  );
}
/** Resets a form's state each time a sheet opens for a different item. */
function useOpenKey(open: boolean, key: string, reset: () => void) {
  const [last, setLast] = useState<string | null>(null);
  const k = open ? key : null;
  if (k !== last) {
    setLast(k);
    if (k) reset();
  }
}

// ---------------------------------------------------------------- shift
export function ShiftSheet({ open, onClose, editId, defaultDate }: { open: boolean; onClose: () => void; editId?: string | null; defaultDate?: string }) {
  const { sb, updateSb, today } = useStore();
  const fmt = useMoney();
  const existing = editId ? sb.shifts.find((s) => s.id === editId) : undefined;
  const blank = (): Omit<Shift, "id"> => ({ jobId: sb.jobs.find((j) => j.active)?.id ?? "", date: defaultDate ?? today, start: "17:00", end: "21:00", breakMin: 0, rate: null, status: "scheduled", notes: "" });
  const [s, setS] = useState<Omit<Shift, "id">>(blank());
  const [rate, setRate] = useState("");
  const [weeks, setWeeks] = useState(1);
  const [err, setErr] = useState<string | null>(null);
  const [addingJob, setAddingJob] = useState(false);
  useOpenKey(open, editId ?? `new-${defaultDate}`, () => {
    const v = existing ? { ...existing } : blank();
    setS(v);
    setRate(v.rate === null ? "" : String(v.rate));
    setWeeks(1);
    setErr(null);
  });
  const c = calcShift(sb, { ...s, id: "x", rate: rate === "" ? null : parseAmount(rate, 1000) ?? 0 });

  const save = () => {
    const r = rate.trim() === "" ? null : parseAmount(rate, 1000);
    if (rate.trim() !== "" && r === null) return setErr("Enter a valid hourly rate or leave it empty.");
    const v = { ...s, rate: r, breakMin: Math.round(s.breakMin), notes: s.notes.slice(0, 500) };
    const e = validateShift(v, sb);
    if (e) return setErr(e);
    updateSb((d) => {
      if (existing) Object.assign(d.shifts.find((x) => x.id === existing.id)!, v);
      else addShifts(d, v, weeks);
    });
    onClose();
  };
  if (!sb.jobs.length || addingJob)
    return <JobSheet open={open} onClose={() => (addingJob ? setAddingJob(false) : onClose())} intro="Add the job first. You only do this once." />;
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit shift" : "Add shift"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sh-job">Job</Label>
          <div className="flex gap-2">
            <select id="sh-job" className={selectCls} value={s.jobId} onChange={(e) => setS({ ...s, jobId: e.target.value })}>
              {sb.jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name} ({fmt(j.rate)}/h)
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setAddingJob(true)} className="h-11 px-3 rounded-xl border border-[var(--bd-CBD5E1)] text-sm font-bold shrink-0">
              + Job
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-1.5 col-span-3 sm:col-span-1">
            <Label htmlFor="sh-date">Date</Label>
            <input id="sh-date" type="date" className={inputCls} value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sh-start">Start</Label>
            <input id="sh-start" type="time" className={inputCls} value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sh-end">End</Label>
            <input id="sh-end" type="time" className={inputCls} value={s.end} onChange={(e) => setS({ ...s, end: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <Label htmlFor="sh-break">Unpaid break (min)</Label>
            <input id="sh-break" type="number" inputMode="numeric" min={0} max={600} step={5} className={inputCls} value={s.breakMin} onChange={(e) => setS({ ...s, breakMin: Number(e.target.value) || 0 })} />
          </div>
        </div>
        <div className="bg-[var(--bg-EFF6FF)] rounded-xl px-3 py-2.5 text-sm text-[var(--tx-1E3A8A)]">
          <b>{fmtHours(c.paidH)}</b> paid · <b>{fmt(c.gross)}</b> estimated gross pay{c.overnight ? " · ends the next day" : ""}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sh-rate">Different rate? (optional)</Label>
            <input id="sh-rate" type="number" inputMode="decimal" min={0} step={0.01} className={inputCls} value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Job's rate" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sh-status">Status</Label>
            <select id="sh-status" className={selectCls} value={s.status} onChange={(e) => setS({ ...s, status: e.target.value as ShiftStatus })}>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Worked</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
        {!existing && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">
              <b>Repeat every week</b>
              <span className="block text-xs text-[var(--tx-475569)]">Adds the same shift for the next weeks</span>
            </span>
            <select aria-label="Number of weeks" className={selectCls.replace("w-full", "w-28")} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
              {[1, 2, 4, 8, 12].map((w) => (
                <option key={w} value={w}>
                  {w === 1 ? "Just once" : `${w} weeks`}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sh-notes">Notes</Label>
          <input id="sh-notes" className={inputCls} maxLength={500} value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} />
        </div>
        <Err msg={err} />
        <SaveRow
          label={existing ? "Save shift" : weeks > 1 ? `Add ${weeks} shifts` : "Add shift"}
          onDelete={
            existing
              ? async () => {
                  if (!(await askConfirm("Delete this shift?", "Delete"))) return;
                  updateSb((d) => void (d.shifts = d.shifts.filter((x) => x.id !== existing.id)));
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Sheet>
  );
}

// ---------------------------------------------------------------- job
export function JobSheet({ open, onClose, editId, intro }: { open: boolean; onClose: () => void; editId?: string | null; intro?: string }) {
  const { sb, updateSb } = useStore();
  const existing = editId ? sb.jobs.find((j) => j.id === editId) : undefined;
  const [j, setJ] = useState({ name: "", rate: "", type: "part-time" as JobType, active: true });
  const [err, setErr] = useState<string | null>(null);
  useOpenKey(open, editId ?? "new-job", () => {
    setJ(existing ? { name: existing.name, rate: String(existing.rate), type: existing.type, active: existing.active } : { name: "", rate: "", type: "part-time", active: true });
    setErr(null);
  });
  const save = () => {
    const rate = parseAmount(j.rate, 1000);
    if (!j.name.trim()) return setErr("Give the job a name.");
    if (rate === null) return setErr("Enter the hourly pay before tax (e.g. 8.50).");
    updateSb((d) => {
      if (existing) Object.assign(d.jobs.find((x) => x.id === existing.id)!, { name: j.name.trim().slice(0, 60), rate, type: j.type, active: j.active });
      else d.jobs.push({ id: uid(), name: j.name.trim().slice(0, 60), rate, type: j.type, color: JOB_COLORS[d.jobs.length % JOB_COLORS.length], active: true } as Job);
    });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit job" : "Add a job"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        {intro && <p className="m-0 text-sm text-[var(--tx-475569)]">{intro}</p>}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="j-name">Job or employer</Label>
          <input id="j-name" className={inputCls} maxLength={60} value={j.name} onChange={(e) => setJ({ ...j, name: e.target.value })} placeholder="e.g. Café, Supermarket, Tutoring" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="j-rate">Hourly pay (before tax)</Label>
            <input id="j-rate" type="number" inputMode="decimal" min={0} step={0.01} className={inputCls} value={j.rate} onChange={(e) => setJ({ ...j, rate: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="j-type">Type</Label>
            <select id="j-type" className={selectCls} value={j.type} onChange={(e) => setJ({ ...j, type: e.target.value as JobType })}>
              {JOB_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {existing && (
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Still working here</span>
            <Toggle on={j.active} onChange={(v) => setJ({ ...j, active: v })} label="Still working here" />
          </div>
        )}
        {existing && <p className="m-0 text-xs text-[var(--tx-475569)]">Changing the pay updates every shift that doesn't have its own rate.</p>}
        <Err msg={err} />
        <SaveRow
          label={existing ? "Save job" : "Add job"}
          onDelete={
            existing
              ? async () => {
                  if (!(await askConfirm(`Delete ${existing.name} and all its shifts? Payments are kept.`, "Delete job"))) return;
                  updateSb((d) => deleteJob(d, existing.id));
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Sheet>
  );
}

// ---------------------------------------------------------------- expense
const METHODS: { value: PayMethod; label: string }[] = [
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
  { value: "transfer", label: "Transfer" },
  { value: "other", label: "Other" },
];
export function ExpenseSheet({ open, onClose, editId }: { open: boolean; onClose: () => void; editId?: string | null }) {
  const { sb, updateSb, today } = useStore();
  const existing = editId ? sb.expenses.find((x) => x.id === editId) : undefined;
  const [x, setX] = useState({ amount: "", category: "Food" as Category, description: "", date: today, method: "card" as PayMethod, notes: "" });
  const [err, setErr] = useState<string | null>(null);
  useOpenKey(open, editId ?? "new-exp", () => {
    setX(existing ? { amount: String(existing.amount), category: existing.category, description: existing.description, date: existing.date, method: existing.method, notes: existing.notes } : { amount: "", category: "Food", description: "", date: today, method: "card", notes: "" });
    setErr(null);
  });
  const save = () => {
    const amount = parseAmount(x.amount);
    if (!amount) return setErr("Enter an amount above 0.");
    if (!isValidISO(x.date)) return setErr("Pick a valid date.");
    const v: Omit<Expense, "id" | "recurringId"> = { amount, category: x.category, description: x.description.trim().slice(0, 120), date: x.date, method: x.method, notes: x.notes.slice(0, 500) };
    updateSb((d) => {
      if (existing) Object.assign(d.expenses.find((e) => e.id === existing.id)!, v);
      else d.expenses.push({ ...v, id: uid(), recurringId: null });
    });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit expense" : "Add expense"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="x-amt">Amount</Label>
          <input id="x-amt" type="number" inputMode="decimal" min={0} step={0.01} autoFocus className={inputCls + " text-xl font-bold h-14"} value={x.amount} onChange={(e) => setX({ ...x, amount: e.target.value })} placeholder="0.00" />
        </div>
        <div role="group" aria-label="Category" className="grid grid-cols-5 gap-1.5">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={x.category === c} onClick={() => setX({ ...x, category: c })} className={`min-h-10 px-1 rounded-lg text-[11px] font-bold ${x.category === c ? "bg-[var(--bg-1D4ED8)] text-white" : "border border-[var(--bd-CBD5E1)]"}`}>
              {c}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="x-desc">Description</Label>
          <input id="x-desc" className={inputCls} maxLength={120} value={x.description} onChange={(e) => setX({ ...x, description: e.target.value })} placeholder="e.g. Lunch, bus pass" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="x-date">Date</Label>
            <input id="x-date" type="date" className={inputCls} value={x.date} onChange={(e) => setX({ ...x, date: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="x-m">Paid by</Label>
            <select id="x-m" className={selectCls} value={x.method} onChange={(e) => setX({ ...x, method: e.target.value as PayMethod })}>
              {METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="x-notes">Notes (optional)</Label>
          <textarea id="x-notes" rows={2} maxLength={500} className={textareaCls} value={x.notes} onChange={(e) => setX({ ...x, notes: e.target.value })} />
        </div>
        <Err msg={err} />
        <SaveRow
          label={existing ? "Save expense" : "Add expense"}
          onDelete={
            existing
              ? async () => {
                  if (!(await askConfirm("Delete this expense?", "Delete"))) return;
                  updateSb((d) => void (d.expenses = d.expenses.filter((e) => e.id !== existing.id)));
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Sheet>
  );
}

// ---------------------------------------------------------------- payment received
export function PaymentSheet({ open, onClose, editId }: { open: boolean; onClose: () => void; editId?: string | null }) {
  const { sb, updateSb, today } = useStore();
  const existing = editId ? sb.payments.find((p) => p.id === editId) : undefined;
  const [p, setP] = useState({ amount: "", date: today, jobId: "" as string, note: "" });
  const [err, setErr] = useState<string | null>(null);
  const [dupOk, setDupOk] = useState(false);
  useOpenKey(open, editId ?? "new-pay", () => {
    setP(existing ? { amount: String(existing.amount), date: existing.date, jobId: existing.jobId ?? "", note: existing.note } : { amount: "", date: today, jobId: sb.jobs[0]?.id ?? "", note: "" });
    setErr(null);
    setDupOk(false);
  });
  const save = () => {
    const amount = parseAmount(p.amount);
    if (!amount) return setErr("Enter the amount you received.");
    if (!isValidISO(p.date) || p.date > today) return setErr("Pick the date you were paid (today or earlier).");
    const v = { amount, date: p.date, jobId: p.jobId || null, note: p.note.slice(0, 200) };
    if (!existing && !dupOk && isDuplicatePayment(sb, v)) {
      setDupOk(true);
      return setErr("You've already recorded this exact payment. Press save again if it really is a second one.");
    }
    updateSb((d) => {
      if (existing) Object.assign(d.payments.find((x) => x.id === existing.id)!, v);
      else d.payments.push({ ...v, id: uid() });
    });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit payment" : "Record pay received"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <p className="m-0 text-xs text-[var(--tx-475569)]">Enter what actually reached your account, from your payslip or banking app.</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="p-amt">Amount received</Label>
            <input id="p-amt" type="number" inputMode="decimal" min={0} step={0.01} className={inputCls} value={p.amount} onChange={(e) => setP({ ...p, amount: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="p-date">Date</Label>
            <input id="p-date" type="date" max={today} className={inputCls} value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="p-job">From</Label>
          <select id="p-job" className={selectCls} value={p.jobId} onChange={(e) => setP({ ...p, jobId: e.target.value })}>
            {sb.jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
            <option value="">Other income</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="p-note">Note</Label>
          <input id="p-note" className={inputCls} maxLength={200} value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="e.g. October wages" />
        </div>
        <Err msg={err} />
        <SaveRow
          label={existing ? "Save" : "Record payment"}
          onDelete={
            existing
              ? async () => {
                  if (!(await askConfirm("Delete this payment record?", "Delete"))) return;
                  updateSb((d) => void (d.payments = d.payments.filter((x) => x.id !== existing.id)));
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Sheet>
  );
}

// ---------------------------------------------------------------- recurring cost
export function RecurringSheet({ open, onClose, editId }: { open: boolean; onClose: () => void; editId?: string | null }) {
  const { sb, updateSb, today } = useStore();
  const existing = editId ? sb.recurring.find((r) => r.id === editId) : undefined;
  const [r, setR] = useState({ name: "", amount: "", frequency: "monthly" as Frequency, nextDate: today, category: "Subscriptions" as Category, active: true });
  const [err, setErr] = useState<string | null>(null);
  useOpenKey(open, editId ?? "new-rec", () => {
    setR(existing ? { ...existing, amount: String(existing.amount) } : { name: "", amount: "", frequency: "monthly", nextDate: today, category: "Subscriptions", active: true });
    setErr(null);
  });
  const save = () => {
    const amount = parseAmount(r.amount);
    if (!r.name.trim()) return setErr("Name it, e.g. Gym or Phone.");
    if (!amount) return setErr("Enter the amount.");
    if (!isValidISO(r.nextDate)) return setErr("Pick the next payment date.");
    const v = { name: r.name.trim().slice(0, 60), amount, frequency: r.frequency, nextDate: r.nextDate, category: r.category, active: r.active };
    updateSb((d) => {
      if (existing) Object.assign(d.recurring.find((x) => x.id === existing.id)!, v);
      else d.recurring.push({ ...v, id: uid() });
    });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit recurring cost" : "Add recurring cost"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="r-name">Name</Label>
            <input id="r-name" className={inputCls} maxLength={60} value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="e.g. Spotify" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="r-amt">Amount</Label>
            <input id="r-amt" type="number" inputMode="decimal" min={0} step={0.01} className={inputCls} value={r.amount} onChange={(e) => setR({ ...r, amount: e.target.value })} />
          </div>
        </div>
        <Segmented<Frequency> label="How often" value={r.frequency} onChange={(v) => setR({ ...r, frequency: v })} options={[{ value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="r-next">Next payment</Label>
            <input id="r-next" type="date" className={inputCls} value={r.nextDate} onChange={(e) => setR({ ...r, nextDate: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="r-cat">Category</Label>
            <select id="r-cat" className={selectCls} value={r.category} onChange={(e) => setR({ ...r, category: e.target.value as Category })}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        {existing && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">
              <b>Active</b>
              <span className="block text-xs text-[var(--tx-475569)]">Pausing it here only stops it in your plan. It doesn't cancel the real subscription.</span>
            </span>
            <Toggle on={r.active} onChange={(v) => setR({ ...r, active: v })} label="Active" />
          </div>
        )}
        <Err msg={err} />
        <SaveRow
          label={existing ? "Save" : "Add recurring cost"}
          onDelete={
            existing
              ? async () => {
                  if (!(await askConfirm(`Remove ${existing.name} from your plan? Past payments stay in your expenses.`, "Remove"))) return;
                  updateSb((d) => void (d.recurring = d.recurring.filter((x) => x.id !== existing.id)));
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Sheet>
  );
}

// ---------------------------------------------------------------- savings goal
export function GoalSheet({ open, onClose, editId }: { open: boolean; onClose: () => void; editId?: string | null }) {
  const { sb, updateSb, today } = useStore();
  const existing = editId ? sb.goals.find((g) => g.id === editId) : undefined;
  const [g, setG] = useState({ title: "", target: "", startAmount: "", targetDate: "" });
  const [err, setErr] = useState<string | null>(null);
  useOpenKey(open, editId ?? "new-goal", () => {
    setG(existing ? { title: existing.title, target: String(existing.target), startAmount: String(existing.startAmount), targetDate: existing.targetDate } : { title: "", target: "", startAmount: "", targetDate: "" });
    setErr(null);
  });
  const save = () => {
    const target = parseAmount(g.target);
    const start = parseAmount(g.startAmount || "0");
    if (!g.title.trim()) return setErr("Name your goal.");
    if (!target) return setErr("Enter a target amount above 0.");
    if (start === null) return setErr("Amount already saved must be 0 or more.");
    if (g.targetDate && !isValidISO(g.targetDate)) return setErr("Pick a valid date or leave it empty.");
    const v = { title: g.title.trim().slice(0, 60), target, startAmount: start, targetDate: g.targetDate };
    updateSb((d) => {
      if (existing) Object.assign(d.goals.find((x) => x.id === existing.id)!, v);
      else d.goals.push({ ...v, id: uid(), createdAt: today });
    });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit goal" : "New savings goal"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="g-title">What are you saving for?</Label>
          <input id="g-title" className={inputCls} maxLength={60} value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} placeholder="e.g. Laptop, Holiday, Emergency fund" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g-target">Target</Label>
            <input id="g-target" type="number" inputMode="decimal" min={0} className={inputCls} value={g.target} onChange={(e) => setG({ ...g, target: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g-start">Saved already</Label>
            <input id="g-start" type="number" inputMode="decimal" min={0} className={inputCls} value={g.startAmount} onChange={(e) => setG({ ...g, startAmount: e.target.value })} placeholder="0" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g-date">By (optional)</Label>
            <input id="g-date" type="date" className={inputCls} value={g.targetDate} onChange={(e) => setG({ ...g, targetDate: e.target.value })} />
          </div>
        </div>
        <Err msg={err} />
        <SaveRow
          label={existing ? "Save goal" : "Create goal"}
          onDelete={
            existing
              ? async () => {
                  if (!(await askConfirm(`Delete “${existing.title}” and its contributions?`, "Delete goal"))) return;
                  updateSb((d) => deleteGoal(d, existing.id));
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </Sheet>
  );
}

/** Add money to one goal. A contribution always belongs to exactly one goal. */
export function ContributionSheet({ goalId, onClose }: { goalId: string | null; onClose: () => void }) {
  const { sb, updateSb, today } = useStore();
  const goal = sb.goals.find((g) => g.id === goalId);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [err, setErr] = useState<string | null>(null);
  useOpenKey(!!goalId, goalId ?? "", () => {
    setAmount("");
    setDate(today);
    setErr(null);
  });
  const save = () => {
    const a = parseAmount(amount);
    if (!a) return setErr("Enter an amount above 0.");
    if (!isValidISO(date) || date > today) return setErr("Pick today or an earlier date.");
    updateSb((d) => void d.contributions.push({ id: uid(), goalId: goalId!, date, amount: a, note: "" }));
    onClose();
  };
  return (
    <Sheet open={!!goal} onClose={onClose} title={`Add to ${goal?.title ?? "goal"}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-amt">Amount moved to savings</Label>
            <input id="c-amt" type="number" inputMode="decimal" min={0} step={0.01} className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-date">Date</Label>
            <input id="c-date" type="date" max={today} className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <p className="m-0 text-xs text-[var(--tx-475569)]">Savings aren't counted as spending.</p>
        <Err msg={err} />
        <SaveRow label="Add to savings" />
      </form>
    </Sheet>
  );
}
