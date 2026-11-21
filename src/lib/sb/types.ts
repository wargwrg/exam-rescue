// Student Balance: data types. Everything is entered by the student by hand; no bank access.
import type { ISODate } from "../types";
import { isValidISO } from "../dates";

export const CATEGORIES = ["Food", "Transport", "Rent", "Education", "Entertainment", "Shopping", "Subscriptions", "Gym", "Phone", "Other"] as const;
export type Category = (typeof CATEGORIES)[number];
export type JobType = "part-time" | "zero-hours" | "casual" | "full-time" | "self-employed" | "other";
export type ShiftStatus = "scheduled" | "completed" | "cancelled";
export type PayMethod = "card" | "cash" | "transfer" | "other";
export type Frequency = "weekly" | "monthly" | "yearly";

export interface Job {
  id: string;
  name: string;
  rate: number; // hourly gross pay
  type: JobType;
  color: string;
  active: boolean;
}

export interface Shift {
  id: string;
  jobId: string;
  date: ISODate; // the day the shift starts
  start: string; // "HH:MM"
  end: string; // "HH:MM"; earlier than start means it ends the next day
  breakMin: number; // unpaid break
  rate: number | null; // overrides the job's rate for this shift
  status: ShiftStatus;
  notes: string;
}

export interface Payment {
  id: string;
  date: ISODate;
  jobId: string | null;
  amount: number;
  note: string;
}

export interface Expense {
  id: string;
  date: ISODate;
  amount: number;
  category: Category;
  description: string;
  method: PayMethod;
  notes: string;
  recurringId: string | null; // set when this is a recurring bill being marked as paid
}

export interface Goal {
  id: string;
  title: string;
  target: number;
  startAmount: number; // already saved before tracking began
  targetDate: ISODate | "";
  createdAt: ISODate;
}

/** Money moved into savings. Not spending; belongs to exactly one goal. */
export interface Contribution {
  id: string;
  goalId: string;
  date: ISODate;
  amount: number;
  note: string;
}

export interface Recurring {
  id: string;
  name: string;
  amount: number;
  frequency: Frequency;
  nextDate: ISODate;
  category: Category;
  active: boolean;
}

/** A weekly fixed commitment, e.g. lessons on Monday 09:00–15:00. */
export interface Commitment {
  id: string;
  name: string;
  kind: "class" | "other";
  weekday: number; // 0 = Monday
  start: string;
  end: string;
}

/** Study items for students who don't use Exam Rescue / Coursework Command. */
export interface ManualStudy {
  id: string;
  title: string;
  date: ISODate;
  kind: "exam" | "deadline" | "study";
  hours: number; // study hours planned for that date (0 for a deadline marker)
}

export interface SbPrefs {
  currency: string; // ISO code, e.g. "EUR"
  weeklyStudyTarget: number;
  typicalWorkHours: number;
  monthlyExpenses: number; // estimate used before there's real spending data
  sleepHours: number; // per night
  personalHours: number; // per day: meals, travel, rest, social
  deductionPct: number; // the student's own estimate of tax/insurance taken from gross pay (0–60)
  syncStudyPlans: boolean; // shifts and classes limit study hours in Exam Rescue / Coursework Command
}

export interface SbData {
  version: 1;
  setupDone: boolean;
  jobs: Job[];
  shifts: Shift[];
  payments: Payment[];
  expenses: Expense[];
  budgets: Partial<Record<Category, number>>;
  goals: Goal[];
  contributions: Contribution[];
  recurring: Recurring[];
  commitments: Commitment[];
  manualStudy: ManualStudy[];
  prefs: SbPrefs;
}

export function emptySb(): SbData {
  return {
    version: 1,
    setupDone: false,
    jobs: [],
    shifts: [],
    payments: [],
    expenses: [],
    budgets: {},
    goals: [],
    contributions: [],
    recurring: [],
    commitments: [],
    manualStudy: [],
    prefs: { currency: "EUR", weeklyStudyTarget: 15, typicalWorkHours: 15, monthlyExpenses: 300, sleepHours: 8, personalHours: 4, deductionPct: 0, syncStudyPlans: false },
  };
}

const arr = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]).filter((v) => v && typeof (v as { id?: unknown }).id === "string") : []);
const dated = <T extends { date: string }>(xs: T[]) => xs.filter((x) => isValidISO(x.date));
const money = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.round(x * 100) / 100 : 0);
const hhmm = (x: unknown, def: string) => (typeof x === "string" && /^\d{2}:\d{2}$/.test(x) ? x : def);

/** Fills in missing fields and drops values that would break the maths. */
export function normalizeSb(raw: unknown): SbData {
  const base = emptySb();
  if (!raw || typeof raw !== "object") return base;
  const d = raw as Partial<SbData>;
  const p = { ...base.prefs, ...(d.prefs || {}) };
  return {
    ...base,
    setupDone: !!d.setupDone,
    jobs: arr<Job>(d.jobs).map((j) => ({ ...j, name: j.name ?? "Job", rate: money(j.rate), type: j.type ?? "part-time", color: j.color ?? "#1D4ED8", active: j.active !== false })),
    shifts: dated(arr<Shift>(d.shifts)).map((s) => ({ ...s, start: hhmm(s.start, "09:00"), end: hhmm(s.end, "17:00"), breakMin: Math.max(0, Math.min(600, Number(s.breakMin) || 0)), rate: s.rate === null || s.rate === undefined ? null : money(s.rate), status: s.status ?? "scheduled", notes: s.notes ?? "" })),
    payments: dated(arr<Payment>(d.payments)).map((x) => ({ ...x, amount: money(x.amount), note: x.note ?? "", jobId: x.jobId ?? null })),
    expenses: dated(arr<Expense>(d.expenses)).map((x) => ({ ...x, amount: money(x.amount), category: (CATEGORIES as readonly string[]).includes(x.category) ? x.category : "Other", description: x.description ?? "", method: x.method ?? "card", notes: x.notes ?? "", recurringId: x.recurringId ?? null })),
    budgets: d.budgets && typeof d.budgets === "object" ? Object.fromEntries(Object.entries(d.budgets).filter(([k, v]) => (CATEGORIES as readonly string[]).includes(k) && typeof v === "number" && v >= 0)) : {},
    goals: arr<Goal>(d.goals).map((g) => ({ ...g, target: money(g.target), startAmount: money(g.startAmount), targetDate: g.targetDate ?? "" })),
    contributions: dated(arr<Contribution>(d.contributions)).map((c) => ({ ...c, amount: money(c.amount), note: c.note ?? "" })),
    recurring: arr<Recurring>(d.recurring).filter((r) => isValidISO(r.nextDate)).map((r) => ({ ...r, amount: money(r.amount), frequency: r.frequency ?? "monthly", category: r.category ?? "Subscriptions", active: r.active !== false })),
    commitments: arr<Commitment>(d.commitments).map((c) => ({ ...c, start: hhmm(c.start, "09:00"), end: hhmm(c.end, "15:00"), weekday: Math.max(0, Math.min(6, Math.round(Number(c.weekday) || 0))) })),
    manualStudy: dated(arr<ManualStudy>(d.manualStudy)).map((m) => ({ ...m, hours: Math.max(0, Math.min(24, Number(m.hours) || 0)) })),
    prefs: {
      ...p,
      sleepHours: Math.max(4, Math.min(12, Number(p.sleepHours) || 8)),
      personalHours: Math.max(0, Math.min(12, Number(p.personalHours) || 0)),
      deductionPct: Math.max(0, Math.min(60, Number(p.deductionPct) || 0)),
    },
  };
}
