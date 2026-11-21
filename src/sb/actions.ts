// Changes to Student Balance data (each edits a draft copy, see store.updateSb).
import { uid } from "../lib/demo";
import { isValidISO } from "../lib/dates";
import type { ISODate } from "../lib/types";
import { nextOccurrence, toMin } from "../lib/sb/engine";
import type { Expense, SbData, Shift } from "../lib/sb/types";

export const JOB_COLORS = ["#1D4ED8", "#16A34A", "#DB2777", "#EA580C", "#7C3AED", "#0891B2"];

export function validateShift(s: Omit<Shift, "id">, sb: SbData): string | null {
  if (!sb.jobs.some((j) => j.id === s.jobId)) return "Choose a job.";
  if (!isValidISO(s.date)) return "Pick a valid date.";
  if (!/^\d{2}:\d{2}$/.test(s.start) || !/^\d{2}:\d{2}$/.test(s.end)) return "Pick a start and end time.";
  if (s.start === s.end) return "Start and end can't be the same time.";
  const len = ((toMin(s.end) - toMin(s.start) + 1440) % 1440) / 60;
  if (!(s.breakMin >= 0) || s.breakMin / 60 >= len) return "The unpaid break must be shorter than the shift.";
  if (s.rate !== null && !(s.rate >= 0 && s.rate <= 1000)) return "Enter an hourly rate between 0 and 1000.";
  return null;
}

/** Adds the same shift on several weekly repeats (for a regular rota). */
export function addShifts(d: SbData, s: Omit<Shift, "id">, weeks: number) {
  for (let i = 0; i < Math.max(1, Math.min(26, weeks)); i++) {
    const date = new Date(Date.parse(s.date + "T00:00:00Z") + i * 7 * 86400000).toISOString().slice(0, 10);
    d.shifts.push({ ...s, id: uid(), date });
  }
}

/** Marks a recurring cost as paid: records one expense and moves the next date on, so it's never counted twice. */
export function payRecurring(d: SbData, rid: string, date: ISODate) {
  const r = d.recurring.find((x) => x.id === rid);
  if (!r) return;
  const e: Expense = { id: uid(), date, amount: r.amount, category: r.category, description: r.name, method: "card", notes: "Recurring payment", recurringId: r.id };
  d.expenses.push(e);
  r.nextDate = nextOccurrence(r.nextDate, r.frequency);
}

export function deleteJob(d: SbData, jobId: string) {
  d.jobs = d.jobs.filter((j) => j.id !== jobId);
  d.shifts = d.shifts.filter((s) => s.jobId !== jobId);
  for (const p of d.payments) if (p.jobId === jobId) p.jobId = null;
}

export function deleteGoal(d: SbData, goalId: string) {
  d.goals = d.goals.filter((g) => g.id !== goalId);
  d.contributions = d.contributions.filter((c) => c.goalId !== goalId);
}

/** Avoid saving the same payment twice by accident (same date, job and amount within a minute of each other). */
export function isDuplicatePayment(d: SbData, p: { date: ISODate; jobId: string | null; amount: number }) {
  return d.payments.some((x) => x.date === p.date && x.jobId === p.jobId && Math.abs(x.amount - p.amount) < 0.005);
}
