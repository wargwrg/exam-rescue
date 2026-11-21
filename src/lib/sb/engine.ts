// Student Balance calculations. Pure functions, no side effects, all amounts rounded to cents.
//
// Shifts: a shift starts on `date`. If the end time is earlier than (or equal to) the start time, it ends
// the next day (overnight). Paid hours = length − unpaid break. Gross pay = paid hours × rate (the shift's
// own rate if set, otherwise the job's). "Gross" is before any tax or deductions; an optional, clearly
// labelled estimate uses the student's own deduction percentage. No country tax rules are built in.
//
// Money: savings contributions are transfers, never spending. A recurring bill only becomes spending
// when it is marked paid (which records one expense and moves its next date on), so it is never counted
// twice.
//
// Work–study balance: each day has 24h − sleep − personal time of usable hours. Work, classes, other fixed
// commitments and planned study are compared with that. Study plans in Exam Rescue / Coursework Command
// work with daily totals, not exact times, so Student Balance limits each day's study total to the hours left
// after shifts and classes. It does not move sessions to specific times of day.
import type { ISODate } from "../types";
import { addDays, diffDays, isValidISO, parseISO, toISO, weekdayMon0 } from "../dates";
import { CATEGORIES, type Category, type Recurring, type SbData, type Shift } from "./types";

const EPS = 1e-9;
export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const WEEKS_PER_MONTH = 52 / 12;

export function toMin(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || "");
  if (!m) return 0;
  return clamp(Number(m[1]), 0, 23) * 60 + clamp(Number(m[2]), 0, 59);
}

// ---------------------------------------------------------------- shifts
export interface ShiftCalc {
  startMin: number;
  endMin: number; // minutes after the start date's midnight; > 1440 when overnight
  overnight: boolean;
  lengthH: number;
  paidH: number;
  rate: number;
  gross: number;
}

export function calcShift(sb: Pick<SbData, "jobs">, s: Shift): ShiftCalc {
  const startMin = toMin(s.start);
  let endMin = toMin(s.end);
  const overnight = endMin <= startMin;
  if (overnight) endMin += 1440;
  const lengthH = (endMin - startMin) / 60;
  const paidH = Math.max(0, lengthH - Math.max(0, s.breakMin || 0) / 60);
  const rate = s.rate ?? sb.jobs.find((j) => j.id === s.jobId)?.rate ?? 0;
  return { startMin, endMin, overnight, lengthH: r2(lengthH), paidH: r2(paidH), rate, gross: r2(paidH * rate) };
}

/** Hours of the day each shift occupies, split at midnight for overnight shifts. */
export function shiftHoursByDate(sb: Pick<SbData, "jobs">, s: Shift): { date: ISODate; hours: number }[] {
  const c = calcShift(sb, s);
  if (!c.overnight) return [{ date: s.date, hours: c.lengthH }];
  return [
    { date: s.date, hours: r2((1440 - c.startMin) / 60) },
    { date: addDays(s.date, 1), hours: r2((c.endMin - 1440) / 60) },
  ].filter((x) => x.hours > 0);
}

/** A shift counts as worked once it's marked completed, or once its end time has passed (unless cancelled). */
export function isWorked(sb: Pick<SbData, "jobs">, s: Shift, today: ISODate, nowMin: number): boolean {
  if (s.status === "cancelled") return false;
  if (s.status === "completed") return true;
  const c = calcShift(sb, s);
  const endDay = c.overnight ? addDays(s.date, 1) : s.date;
  const endAt = c.overnight ? c.endMin - 1440 : c.endMin;
  return endDay < today || (endDay === today && endAt <= nowMin);
}

export interface ShiftTotals {
  shifts: number;
  paidHours: number;
  gross: number;
}
export function shiftTotals(sb: SbData, from: ISODate, to: ISODate, filter: (s: Shift) => boolean = () => true): ShiftTotals {
  let paid = 0;
  let gross = 0;
  let n = 0;
  for (const s of sb.shifts) {
    if (s.status === "cancelled" || s.date < from || s.date > to || !filter(s)) continue;
    const c = calcShift(sb, s);
    paid += c.paidH;
    gross += c.gross;
    n++;
  }
  return { shifts: n, paidHours: r2(paid), gross: r2(gross) };
}

// ---------------------------------------------------------------- dates
export const monthOf = (d: ISODate) => d.slice(0, 7);
export function monthStart(month: string): ISODate {
  return `${month}-01`;
}
export function monthEnd(month: string): ISODate {
  const [y, m] = month.split("-").map(Number);
  return toISO(new Date(Date.UTC(y, m, 0)));
}
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return toISO(d).slice(0, 7);
}
export function daysInMonth(month: string) {
  return Number(monthEnd(month).slice(8, 10));
}
function addFreq(d: ISODate, f: Recurring["frequency"]): ISODate {
  if (f === "weekly") return addDays(d, 7);
  const t = new Date(parseISO(d));
  const day = t.getUTCDate();
  const months = f === "monthly" ? 1 : 12;
  const target = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return toISO(target);
}
export const nextOccurrence = addFreq;

// ---------------------------------------------------------------- recurring
/** Dates a recurring cost is due between from and to (inclusive), starting at its next unpaid date. */
export function occurrences(r: Recurring, from: ISODate, to: ISODate): ISODate[] {
  if (!r.active || !isValidISO(r.nextDate)) return [];
  const out: ISODate[] = [];
  let d = r.nextDate;
  let guard = 0;
  while (d <= to && guard++ < 400) {
    if (d >= from) out.push(d);
    d = addFreq(d, r.frequency);
  }
  return out;
}
export function monthlyEquivalent(r: Recurring) {
  if (!r.active) return 0;
  return r2(r.frequency === "weekly" ? r.amount * WEEKS_PER_MONTH : r.frequency === "yearly" ? r.amount / 12 : r.amount);
}

// ---------------------------------------------------------------- months
export interface MonthMoney {
  month: string;
  spent: number;
  byCategory: Record<Category, number>;
  received: number;
  saved: number;
  workedGross: number; // shifts worked in the month
  scheduledGross: number; // all non-cancelled shifts in the month
}
export function monthMoney(sb: SbData, month: string, today: ISODate, nowMin: number): MonthMoney {
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  let spent = 0;
  for (const e of sb.expenses) {
    if (monthOf(e.date) !== month) continue;
    spent += e.amount;
    byCategory[e.category] += e.amount;
  }
  for (const c of CATEGORIES) byCategory[c] = r2(byCategory[c]);
  const received = sb.payments.filter((p) => monthOf(p.date) === month).reduce((a, p) => a + p.amount, 0);
  const saved = sb.contributions.filter((c) => monthOf(c.date) === month).reduce((a, c) => a + c.amount, 0);
  let worked = 0;
  let scheduled = 0;
  for (const s of sb.shifts) {
    if (monthOf(s.date) !== month || s.status === "cancelled") continue;
    const g = calcShift(sb, s).gross;
    scheduled += g;
    if (isWorked(sb, s, today, nowMin)) worked += g;
  }
  return { month, spent: r2(spent), byCategory, received: r2(received), saved: r2(saved), workedGross: r2(worked), scheduledGross: r2(scheduled) };
}

export type Tone = "green" | "amber" | "red";
export interface BudgetLine {
  category: Category;
  budget: number;
  spent: number;
  remaining: number;
  pct: number;
  tone: Tone;
}
export function budgetLines(sb: SbData, mm: MonthMoney): BudgetLine[] {
  return CATEGORIES.filter((c) => (sb.budgets[c] ?? 0) > 0).map((c) => {
    const budget = sb.budgets[c]!;
    const spent = mm.byCategory[c];
    const pct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
    return { category: c, budget, spent, remaining: r2(budget - spent), pct, tone: pct > 100 ? "red" : pct >= 80 ? "amber" : "green" };
  });
}

// ---------------------------------------------------------------- savings
export interface GoalCalc {
  goalId: string;
  saved: number;
  remaining: number;
  pct: number;
  monthsLeft: number | null;
  requiredMonthly: number | null;
  avgMonthly: number; // average contributions over the last 3 months
  projectedDate: ISODate | null;
  atRisk: boolean;
  done: boolean;
}
export function goalCalc(sb: SbData, goalId: string, today: ISODate): GoalCalc | null {
  const g = sb.goals.find((x) => x.id === goalId);
  if (!g) return null;
  const contribs = sb.contributions.filter((c) => c.goalId === goalId);
  const saved = r2(g.startAmount + contribs.reduce((a, c) => a + c.amount, 0));
  const remaining = r2(Math.max(0, g.target - saved));
  const pct = g.target > 0 ? Math.min(100, Math.round((saved / g.target) * 100)) : 0;
  const since = addDays(today, -90);
  const avgMonthly = r2(contribs.filter((c) => c.date > since && c.date <= today).reduce((a, c) => a + c.amount, 0) / 3);
  let monthsLeft: number | null = null;
  let requiredMonthly: number | null = null;
  if (isValidISO(g.targetDate)) {
    const days = diffDays(g.targetDate, today);
    monthsLeft = Math.max(0, r2(days / 30.44));
    requiredMonthly = remaining <= 0 ? 0 : days <= 0 ? remaining : r2(remaining / Math.max(days / 30.44, 1 / 30.44));
  }
  let projectedDate: ISODate | null = null;
  if (remaining <= 0) projectedDate = today;
  else if (avgMonthly > 0) projectedDate = addDays(today, Math.ceil((remaining / avgMonthly) * 30.44));
  const done = remaining <= 0;
  const atRisk = !done && isValidISO(g.targetDate) && (g.targetDate < today || projectedDate === null || projectedDate > g.targetDate);
  return { goalId, saved, remaining, pct, monthsLeft, requiredMonthly, avgMonthly, projectedDate, atRisk, done };
}

// ---------------------------------------------------------------- work–study balance
export interface StudySource {
  revision(date: ISODate): number; // Exam Rescue hours planned
  coursework(date: ISODate): number; // Coursework Command hours planned
}

export interface BalanceDay {
  date: ISODate;
  work: number;
  classes: number;
  other: number;
  revision: number;
  coursework: number;
  manual: number;
  study: number;
  committed: number;
  usable: number;
  studyCap: number; // most study that fits after work and fixed commitments
  conflict: boolean; // planned study doesn't fit around work and commitments
}
export type BalanceStatus = "balanced" | "tight" | "overloaded";
export interface WeekBalance {
  days: BalanceDay[];
  totals: { work: number; classes: number; other: number; revision: number; coursework: number; manual: number; study: number; committed: number; usable: number; free: number; pct: number; status: BalanceStatus; studyTarget: number; studyRoom: number; targetRealistic: boolean };
}

export function dailyUsable(sb: SbData) {
  return Math.max(0, 24 - sb.prefs.sleepHours - sb.prefs.personalHours);
}

/** Hours of work and fixed commitments on each date. */
export function fixedHours(sb: SbData, date: ISODate) {
  let work = 0;
  for (const s of sb.shifts) {
    if (s.status === "cancelled") continue;
    if (s.date !== date && s.date !== addDays(date, -1)) continue;
    for (const p of shiftHoursByDate(sb, s)) if (p.date === date) work += p.hours;
  }
  let classes = 0;
  let other = 0;
  const wd = weekdayMon0(date);
  for (const c of sb.commitments) {
    if (c.weekday !== wd) continue;
    let len = (toMin(c.end) - toMin(c.start)) / 60;
    if (len <= 0) len += 24;
    if (c.kind === "class") classes += len;
    else other += len;
  }
  return { work: r2(work), classes: r2(classes), other: r2(other) };
}

/** Most study that fits on a date once work and fixed commitments are taken out. */
export function studyCap(sb: SbData, date: ISODate) {
  const f = fixedHours(sb, date);
  return r2(Math.max(0, dailyUsable(sb) - f.work - f.classes - f.other));
}

export function weekBalance(sb: SbData, weekStartDate: ISODate, study: StudySource | null): WeekBalance {
  const usableDay = dailyUsable(sb);
  const days: BalanceDay[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStartDate, i);
    const f = fixedHours(sb, date);
    const revision = r2(study?.revision(date) ?? 0);
    const coursework = r2(study?.coursework(date) ?? 0);
    const manual = r2(sb.manualStudy.filter((m) => m.date === date).reduce((a, m) => a + m.hours, 0));
    const st = r2(revision + coursework + manual);
    const committed = r2(f.work + f.classes + f.other + st);
    const cap = r2(Math.max(0, usableDay - f.work - f.classes - f.other));
    days.push({ date, ...f, revision, coursework, manual, study: st, committed, usable: usableDay, studyCap: cap, conflict: st > cap + EPS && st > 0 });
  }
  const sum = (k: keyof BalanceDay) => r2(days.reduce((a, d) => a + (d[k] as number), 0));
  const usable = r2(usableDay * 7);
  const committed = sum("committed");
  const pct = usable > 0 ? Math.round((committed / usable) * 100) : 100;
  const studyRoom = r2(Math.max(0, usable - sum("work") - sum("classes") - sum("other")));
  return {
    days,
    totals: {
      work: sum("work"),
      classes: sum("classes"),
      other: sum("other"),
      revision: sum("revision"),
      coursework: sum("coursework"),
      manual: sum("manual"),
      study: sum("study"),
      committed,
      usable,
      free: r2(usable - committed),
      pct,
      status: pct > 100 ? "overloaded" : pct > 85 ? "tight" : "balanced",
      studyTarget: sb.prefs.weeklyStudyTarget,
      studyRoom,
      targetRealistic: studyRoom + EPS >= sb.prefs.weeklyStudyTarget,
    },
  };
}

/** Exceptions to apply to a study plan's daily hours so it never plans more than fits around shifts and classes. */
export function studyLimits(sb: SbData, today: ISODate, days: number, planned: (date: ISODate) => number): Record<ISODate, number> {
  const out: Record<ISODate, number> = {};
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const cap = studyCap(sb, date);
    if (planned(date) > cap + EPS) out[date] = Math.floor(cap * 2 + EPS) / 2;
  }
  return out;
}

// ---------------------------------------------------------------- scenarios
export interface ScenarioInput {
  rate: number;
  currentHours: number; // per week
  newHours: number;
  deductionPct: number;
  monthlyCosts: number; // spending + recurring per month
  goalsRemaining: { title: string; remaining: number }[];
  savingShare: number; // share of any monthly surplus put into savings (0–1)
}
export interface ScenarioResult {
  deltaHours: number;
  weeklyNow: number;
  weeklyNew: number;
  deltaWeekly: number;
  monthlyNow: number;
  monthlyNew: number;
  deltaMonthly: number;
  netMonthlyNow: number;
  netMonthlyNew: number;
  surplusNow: number;
  surplusNew: number;
  studyHoursChange: number;
  goals: { title: string; monthsNow: number | null; monthsNew: number | null }[];
}
export function scenario(i: ScenarioInput): ScenarioResult {
  const keep = 1 - clamp(i.deductionPct, 0, 60) / 100;
  const weeklyNow = r2(i.rate * i.currentHours);
  const weeklyNew = r2(i.rate * i.newHours);
  const mNow = i.rate * i.currentHours * WEEKS_PER_MONTH;
  const mNew = i.rate * i.newHours * WEEKS_PER_MONTH;
  const monthlyNow = r2(mNow);
  const monthlyNew = r2(mNew);
  const netMonthlyNow = r2(mNow * keep);
  const netMonthlyNew = r2(mNew * keep);
  const surplusNow = r2(mNow * keep - i.monthlyCosts);
  const surplusNew = r2(mNew * keep - i.monthlyCosts);
  const months = (surplus: number, rem: number) => (rem <= 0 ? 0 : surplus * i.savingShare > 0 ? Math.ceil(rem / (surplus * i.savingShare)) : null);
  return {
    deltaHours: r2(i.newHours - i.currentHours),
    weeklyNow,
    weeklyNew,
    deltaWeekly: r2(weeklyNew - weeklyNow),
    monthlyNow,
    monthlyNew,
    deltaMonthly: r2(mNew - mNow),
    netMonthlyNow,
    netMonthlyNew,
    surplusNow,
    surplusNew,
    studyHoursChange: r2(i.currentHours - i.newHours),
    goals: i.goalsRemaining.map((g) => ({ title: g.title, monthsNow: months(surplusNow, g.remaining), monthsNew: months(surplusNew, g.remaining) })),
  };
}

/** Hours of work needed to afford a purchase, after the student's own deduction estimate. */
export function hoursToAfford(price: number, rate: number, deductionPct: number): number | null {
  const net = rate * (1 - clamp(deductionPct, 0, 60) / 100);
  return net > 0 ? r2(price / net) : null;
}

/** Average paid hours per week over the next 4 weeks of shifts (or the student's typical hours if none). */
export function typicalWeeklyHours(sb: SbData, today: ISODate): number {
  const t = shiftTotals(sb, today, addDays(today, 27));
  return t.shifts ? r2(t.paidHours / 4) : sb.prefs.typicalWorkHours;
}

/** Pay rate weighted by upcoming hours, else the first active job's rate. */
export function typicalRate(sb: SbData, today: ISODate): number {
  const t = shiftTotals(sb, today, addDays(today, 27));
  if (t.paidHours > 0) return r2(t.gross / t.paidHours);
  return sb.jobs.find((j) => j.active)?.rate ?? 0;
}

// ---------------------------------------------------------------- overview
export interface SbAlert {
  level: "red" | "amber" | "blue";
  text: string;
  href?: string;
}
export interface Overview {
  month: string;
  mm: MonthMoney;
  prev: MonthMoney;
  expectedIncome: number; // all non-cancelled shifts this month (gross)
  pendingIncome: number; // worked but not yet paid (all time)
  upcomingRecurring: { r: Recurring; date: ISODate }[]; // next 30 days
  recurringRestOfMonth: number;
  moneyLeft: number; // received this month − spent − saved
  forecastLeft: number; // expected gross this month − spent − saved − recurring still due
  avgDaily: number;
  topCategory: { category: Category; amount: number } | null;
  changeVsPrev: number | null; // % change in spending vs last month
  budgets: BudgetLine[];
  goals: GoalCalc[];
  weekWork: ShiftTotals;
  upcomingShifts: Shift[];
  alerts: SbAlert[];
}

export function overview(sb: SbData, today: ISODate, nowMin: number, balance: WeekBalance | null, fmt: (n: number) => string): Overview {
  const month = monthOf(today);
  const mm = monthMoney(sb, month, today, nowMin);
  const prev = monthMoney(sb, addMonths(month, -1), today, nowMin);
  let workedAll = 0;
  for (const s of sb.shifts) if (isWorked(sb, s, today, nowMin)) workedAll += calcShift(sb, s).gross;
  const receivedAll = sb.payments.reduce((a, p) => a + p.amount, 0);
  const pendingIncome = r2(Math.max(0, workedAll - receivedAll));
  const end30 = addDays(today, 30);
  const upcomingRecurring = sb.recurring
    .flatMap((r) => occurrences(r, today, end30).map((date) => ({ r, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
  const recurringRestOfMonth = r2(sb.recurring.flatMap((r) => occurrences(r, today, monthEnd(month)).map(() => r.amount)).reduce((a, b) => a + b, 0));
  const dayOfMonth = Number(today.slice(8, 10));
  const avgDaily = r2(mm.spent / Math.max(1, dayOfMonth));
  const top = CATEGORIES.map((c) => ({ category: c, amount: mm.byCategory[c] })).sort((a, b) => b.amount - a.amount)[0];
  const budgets = budgetLines(sb, mm);
  const goals = sb.goals.map((g) => goalCalc(sb, g.id, today)!).filter(Boolean);
  const ws = addDays(today, -weekdayMon0(today));
  const weekWork = shiftTotals(sb, ws, addDays(ws, 6));
  const upcomingShifts = sb.shifts
    .filter((s) => s.status !== "cancelled" && !isWorked(sb, s, today, nowMin) && s.date <= addDays(today, 14))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

  const alerts: SbAlert[] = [];
  for (const b of budgets) {
    if (b.tone === "red") alerts.push({ level: "red", text: `${b.category}: ${fmt(b.spent)} spent, ${fmt(-b.remaining)} over this month's ${fmt(b.budget)} budget.`, href: "#/sb/budget" });
    else if (b.tone === "amber") alerts.push({ level: "amber", text: `${b.category}: ${b.pct}% of this month's budget used.`, href: "#/sb/budget" });
  }
  for (const u of upcomingRecurring.filter((u) => diffDays(u.date, today) <= 7))
    alerts.push({ level: "blue", text: `${u.r.name} (${fmt(u.r.amount)}) is due ${u.date === today ? "today" : `in ${diffDays(u.date, today)} day${diffDays(u.date, today) === 1 ? "" : "s"}`}.`, href: "#/sb/expenses" });
  for (const g of goals) {
    const goal = sb.goals.find((x) => x.id === g.goalId)!;
    if (g.atRisk)
      alerts.push({
        level: "amber",
        text: `Savings goal “${goal.title}” is at risk: ${g.requiredMonthly !== null ? `you need about ${fmt(g.requiredMonthly)} a month` : "no target date"}${g.avgMonthly > 0 ? `, you're saving about ${fmt(g.avgMonthly)}` : ", and nothing has been added in 3 months"}.`,
        href: "#/sb/savings",
      });
  }
  if (balance) {
    const clashes = balance.days.filter((d) => d.conflict);
    if (clashes.length)
      alerts.push({ level: "red", text: `Work–study clash on ${clashes.length} day${clashes.length > 1 ? "s" : ""} this week: planned study doesn't fit around your shifts and classes.`, href: "#/sb/balance" });
    if (balance.totals.status === "overloaded") alerts.push({ level: "red", text: `This week is overloaded: ${balance.totals.committed}h committed of ${balance.totals.usable}h usable.`, href: "#/sb/balance" });
    else if (!balance.totals.targetRealistic)
      alerts.push({ level: "amber", text: `Your ${balance.totals.studyTarget}h study target doesn't fit this week: only ${balance.totals.studyRoom}h are free after work and commitments.`, href: "#/sb/balance" });
  }
  const shortPaid = mm.workedGross > 0 && mm.received + 0.01 < mm.workedGross && prev.received + 0.01 < prev.workedGross;
  if (pendingIncome > 0 && shortPaid)
    alerts.push({ level: "amber", text: `You've been paid ${fmt(pendingIncome)} less than your worked shifts add up to. Check your payslips, or record payments you've received.`, href: "#/sb/income" });

  const moneyLeft = r2(mm.received - mm.spent - mm.saved);
  const forecastLeft = r2(mm.scheduledGross - mm.spent - mm.saved - recurringRestOfMonth);
  return {
    month,
    mm,
    prev,
    expectedIncome: mm.scheduledGross,
    pendingIncome,
    upcomingRecurring,
    recurringRestOfMonth,
    moneyLeft,
    forecastLeft,
    avgDaily,
    topCategory: top && top.amount > 0 ? top : null,
    changeVsPrev: prev.spent > 0 ? Math.round(((mm.spent - prev.spent) / prev.spent) * 100) : null,
    budgets,
    goals,
    weekWork,
    upcomingShifts,
    alerts,
  };
}

export function formatMoney(currency: string) {
  let f: Intl.NumberFormat;
  try {
    f = new Intl.NumberFormat("en-IE", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  } catch {
    f = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
  }
  return (n: number) => f.format(r2(n));
}
