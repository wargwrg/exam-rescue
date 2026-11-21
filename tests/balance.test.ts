import { describe, expect, it } from "vitest";
import {
  budgetLines,
  calcShift,
  goalCalc,
  hoursToAfford,
  isWorked,
  monthMoney,
  monthlyEquivalent,
  occurrences,
  overview,
  scenario,
  shiftHoursByDate,
  shiftTotals,
  studyLimits,
  weekBalance,
  formatMoney,
} from "../src/lib/sb/engine";
import { emptySb, normalizeSb, type SbData, type Shift } from "../src/lib/sb/types";
import { addDays } from "../src/lib/dates";

const TODAY = "2026-11-18"; // Wednesday
const MON = "2026-11-16";
const fmt = formatMoney("EUR");
let n = 0;
const id = () => `x${++n}`;

function base(): SbData {
  const d = emptySb();
  d.setupDone = true;
  d.jobs = [
    { id: "cafe", name: "Café", rate: 8.5, type: "part-time", color: "#1D4ED8", active: true },
    { id: "shop", name: "Shop", rate: 10, type: "zero-hours", color: "#16A34A", active: true },
  ];
  return d;
}
const shift = (p: Partial<Shift>): Shift => ({ id: id(), jobId: "cafe", date: MON, start: "09:00", end: "17:00", breakMin: 0, rate: null, status: "scheduled", notes: "", ...p });

describe("shifts and earnings", () => {
  it("brief example: Mon 16–20, Fri 17–22, Sat 10–17 with a 30 min break = 15.5h, €131.75", () => {
    const sb = base();
    sb.shifts = [shift({ date: MON, start: "16:00", end: "20:00" }), shift({ date: addDays(MON, 4), start: "17:00", end: "22:00" }), shift({ date: addDays(MON, 5), start: "10:00", end: "17:00", breakMin: 30 })];
    const t = shiftTotals(sb, MON, addDays(MON, 6));
    expect(t.paidHours).toBe(15.5);
    expect(t.gross).toBe(131.75);
  });
  it("overnight shift crosses midnight and splits its hours across both days", () => {
    const sb = base();
    const s = shift({ start: "22:00", end: "06:00", breakMin: 30 });
    const c = calcShift(sb, s);
    expect(c.overnight).toBe(true);
    expect(c.lengthH).toBe(8);
    expect(c.paidH).toBe(7.5);
    expect(c.gross).toBe(63.75);
    expect(shiftHoursByDate(sb, s)).toEqual([
      { date: MON, hours: 2 },
      { date: addDays(MON, 1), hours: 6 },
    ]);
  });
  it("a break longer than the shift pays nothing, never negative", () => {
    expect(calcShift(base(), shift({ start: "10:00", end: "11:00", breakMin: 90 })).gross).toBe(0);
  });
  it("multiple jobs use their own rates; a shift's own rate overrides the job", () => {
    const sb = base();
    sb.shifts = [shift({ jobId: "cafe", start: "10:00", end: "14:00" }), shift({ jobId: "shop", start: "15:00", end: "19:00" }), shift({ jobId: "shop", start: "20:00", end: "21:00", rate: 15 })];
    expect(shiftTotals(sb, MON, MON).gross).toBe(34 + 40 + 15);
    expect(shiftTotals(sb, MON, MON, (s) => s.jobId === "shop").paidHours).toBe(5);
  });
  it("changing the hourly pay updates every shift without a custom rate", () => {
    const sb = base();
    sb.shifts = [shift({ start: "10:00", end: "14:00" }), shift({ start: "15:00", end: "16:00", rate: 12 })];
    sb.jobs[0].rate = 9.25;
    expect(shiftTotals(sb, MON, MON).gross).toBe(37 + 12);
  });
  it("cancelled shifts don't count; past shifts count as worked", () => {
    const sb = base();
    const past = shift({ date: addDays(TODAY, -1) });
    const later = shift({ date: TODAY, start: "18:00", end: "22:00" });
    const off = shift({ date: addDays(TODAY, -1), status: "cancelled" });
    sb.shifts = [past, later, off];
    expect(isWorked(sb, past, TODAY, 600)).toBe(true);
    expect(isWorked(sb, later, TODAY, 600)).toBe(false);
    expect(isWorked(sb, later, TODAY, 22 * 60)).toBe(true);
    expect(isWorked(sb, off, TODAY, 600)).toBe(false);
    expect(shiftTotals(sb, addDays(TODAY, -1), TODAY).shifts).toBe(2);
  });
});

describe("money", () => {
  it("over budget turns red; savings transfers are not spending", () => {
    const sb = base();
    sb.budgets = { Food: 150, Transport: 50, Entertainment: 100 };
    sb.expenses = [
      { id: "e1", date: "2026-11-02", amount: 120, category: "Food", description: "", method: "card", notes: "", recurringId: null },
      { id: "e2", date: "2026-11-10", amount: 45.5, category: "Food", description: "", method: "card", notes: "", recurringId: null },
      { id: "e3", date: "2026-11-11", amount: 42, category: "Transport", description: "", method: "cash", notes: "", recurringId: null },
    ];
    sb.goals = [{ id: "g", title: "Laptop", target: 900, startAmount: 0, targetDate: "", createdAt: "2026-10-01" }];
    sb.contributions = [{ id: "c", goalId: "g", date: "2026-11-05", amount: 200, note: "" }];
    const mm = monthMoney(sb, "2026-11", TODAY, 600);
    expect(mm.spent).toBe(207.5);
    expect(mm.saved).toBe(200);
    const lines = budgetLines(sb, mm);
    expect(lines.find((l) => l.category === "Food")).toMatchObject({ spent: 165.5, remaining: -15.5, tone: "red" });
    expect(lines.find((l) => l.category === "Transport")?.tone).toBe("amber");
    expect(lines.find((l) => l.category === "Entertainment")?.tone).toBe("green");
    expect(overview(sb, TODAY, 600, null, fmt).alerts.some((a) => a.level === "red" && a.text.startsWith("Food"))).toBe(true);
  });
  it("editing or deleting an expense changes the totals", () => {
    const sb = base();
    sb.expenses = [
      { id: "e1", date: "2026-11-02", amount: 20, category: "Food", description: "", method: "card", notes: "", recurringId: null },
      { id: "e2", date: "2026-11-03", amount: 30, category: "Shopping", description: "", method: "card", notes: "", recurringId: null },
    ];
    expect(monthMoney(sb, "2026-11", TODAY, 0).spent).toBe(50);
    sb.expenses[0].amount = 25;
    sb.expenses = sb.expenses.filter((e) => e.id !== "e2");
    const mm = monthMoney(sb, "2026-11", TODAY, 0);
    expect(mm.spent).toBe(25);
    expect(mm.byCategory.Shopping).toBe(0);
  });
  it("recurring costs: month-end dates, monthly equivalent, and no double counting once paid", () => {
    const r = { id: "r", name: "Gym", amount: 30, frequency: "monthly" as const, nextDate: "2027-01-31", category: "Gym" as const, active: true };
    expect(occurrences(r, "2027-01-01", "2027-04-30")).toEqual(["2027-01-31", "2027-02-28", "2027-03-28", "2027-04-28"]);
    expect(monthlyEquivalent({ ...r, frequency: "weekly", amount: 12 })).toBe(52);
    expect(monthlyEquivalent({ ...r, frequency: "yearly", amount: 120 })).toBe(10);
    expect(occurrences({ ...r, active: false }, "2027-01-01", "2027-12-31")).toEqual([]);
  });
  it("paid less than worked shows pending income and an alert (scenario 11)", () => {
    const sb = base();
    sb.shifts = [shift({ date: "2026-10-05", start: "10:00", end: "20:00" }), shift({ date: "2026-11-02", start: "10:00", end: "20:00" })];
    sb.payments = [{ id: "p", date: "2026-11-01", jobId: "cafe", amount: 60, note: "" }];
    const o = overview(sb, TODAY, 600, null, fmt);
    expect(o.pendingIncome).toBe(170 - 60);
    expect(o.alerts.some((a) => a.text.includes("less than your worked shifts"))).toBe(true);
  });
});

describe("savings goals (scenario 7)", () => {
  it("works out what's left and the monthly amount needed", () => {
    const sb = base();
    sb.goals = [{ id: "g", title: "Laptop", target: 1200, startAmount: 200, targetDate: addDays(TODAY, 183), createdAt: TODAY }];
    sb.contributions = [
      { id: "a", goalId: "g", date: addDays(TODAY, -40), amount: 100, note: "" },
      { id: "b", goalId: "other", date: addDays(TODAY, -10), amount: 500, note: "" },
    ];
    const g = goalCalc(sb, "g", TODAY)!;
    expect(g.saved).toBe(300);
    expect(g.remaining).toBe(900);
    expect(g.pct).toBe(25);
    expect(g.requiredMonthly).toBeCloseTo(150, 0);
    expect(g.avgMonthly).toBeCloseTo(33.33, 1);
    expect(g.atRisk).toBe(true);
  });
});

describe("work–study balance (scenarios 9 & 10)", () => {
  it("brief example: 68 committed hours compared with usable hours", () => {
    const sb = base();
    sb.prefs.sleepHours = 8;
    sb.prefs.personalHours = 4;
    // 20h lessons (Mon–Fri 4h), 25h work, 8h other, 15h revision
    sb.commitments = [0, 1, 2, 3, 4].map((wd) => ({ id: id(), name: "Lessons", kind: "class" as const, weekday: wd, start: "09:00", end: "13:00" }));
    sb.commitments.push({ id: id(), name: "Football", kind: "other", weekday: 5, start: "09:00", end: "17:00" });
    sb.shifts = [0, 1, 2, 3, 4].map((k) => shift({ date: addDays(MON, k), start: "16:00", end: "21:00" }));
    const study = { revision: (d: string) => (d >= MON && d <= addDays(MON, 6) ? 15 / 7 : 0), coursework: () => 0 };
    const w = weekBalance(sb, MON, study);
    expect(w.totals.committed).toBeCloseTo(68, 1);
    expect(w.totals.usable).toBe(84);
    expect(w.totals.status).toBe("balanced");
    expect(w.totals.pct).toBe(81);
  });
  it("a shift on a revision day: clash detected, and study is limited to what fits", () => {
    const sb = base();
    sb.prefs.sleepHours = 8;
    sb.prefs.personalHours = 6; // 10 usable hours
    sb.commitments = [{ id: "c", name: "School", kind: "class", weekday: 1, start: "08:00", end: "14:00" }]; // Tuesday 6h
    sb.shifts = [shift({ date: addDays(MON, 1), start: "17:00", end: "21:00" })]; // Tuesday 4h
    const study = { revision: (d: string) => (d === addDays(MON, 1) ? 2 : 1), coursework: () => 0 };
    const w = weekBalance(sb, MON, study);
    const tue = w.days[1];
    expect(tue.studyCap).toBe(0);
    expect(tue.conflict).toBe(true);
    expect(w.days[0].conflict).toBe(false);
    const limits = studyLimits(sb, MON, 7, (d) => (d === addDays(MON, 1) ? 2 : 1));
    expect(limits).toEqual({ [addDays(MON, 1)]: 0 });
  });
  it("study target realism", () => {
    const sb = base();
    sb.prefs.weeklyStudyTarget = 90;
    expect(weekBalance(sb, MON, null).totals.targetRealistic).toBe(false);
    sb.prefs.weeklyStudyTarget = 20;
    expect(weekBalance(sb, MON, null).totals.targetRealistic).toBe(true);
  });
  it("overnight shift time lands on the right days", () => {
    const sb = base();
    sb.shifts = [shift({ date: addDays(MON, 6), start: "20:00", end: "04:00" })]; // Sunday night into Monday
    const w = weekBalance(sb, MON, null);
    expect(w.days[6].work).toBe(4);
    expect(weekBalance(sb, addDays(MON, 7), null).days[0].work).toBe(4);
  });
});

describe("scenario calculator (scenario 8)", () => {
  it("brief example: 25h → 20h at €8.50", () => {
    const r = scenario({ rate: 8.5, currentHours: 25, newHours: 20, deductionPct: 0, monthlyCosts: 600, goalsRemaining: [{ title: "Car", remaining: 1000 }], savingShare: 1 });
    expect(r.deltaHours).toBe(-5);
    expect(r.deltaWeekly).toBe(-42.5);
    expect(r.deltaMonthly).toBeCloseTo(-184.17, 2);
    expect(r.studyHoursChange).toBe(5);
    expect(r.goals[0].monthsNow).toBe(Math.ceil(1000 / (212.5 * 52 / 12 - 600)));
    expect(r.goals[0].monthsNew! >= r.goals[0].monthsNow!).toBe(true);
  });
  it("deductions apply only to the clearly labelled estimate", () => {
    const r = scenario({ rate: 10, currentHours: 10, newHours: 10, deductionPct: 20, monthlyCosts: 0, goalsRemaining: [], savingShare: 1 });
    expect(r.monthlyNow).toBeCloseTo(433.33, 2);
    expect(r.netMonthlyNow).toBeCloseTo(346.67, 2);
  });
  it("hours of work to afford a purchase", () => {
    expect(hoursToAfford(850, 8.5, 0)).toBe(100);
    expect(hoursToAfford(100, 0, 0)).toBeNull();
  });
});

describe("bad data", () => {
  it("normalises junk without crashing", () => {
    const sb = normalizeSb({ jobs: [{ id: "j", rate: -4 }], shifts: [{ id: "s", jobId: "j", date: TODAY, start: "nope", end: "25:99", breakMin: -10 }], expenses: [{ id: "e", date: TODAY, amount: "12", category: "Weird" }, { id: "nodate", amount: 5 }], prefs: { sleepHours: 30, deductionPct: 200 } });
    expect(sb.jobs[0].rate).toBe(0);
    expect(sb.shifts[0].breakMin).toBe(0);
    expect(sb.expenses[0].category).toBe("Other");
    expect(sb.expenses[0].amount).toBe(0);
    expect(sb.expenses).toHaveLength(1);
    expect(sb.prefs.sleepHours).toBe(12);
    expect(sb.prefs.deductionPct).toBe(60);
    expect(() => overview(sb, TODAY, 0, weekBalance(sb, MON, null), fmt)).not.toThrow();
  });
});

import { computePlan } from "../src/lib/engine";
import { emptyData } from "../src/lib/types";
import { studyCap } from "../src/lib/sb/engine";
import { weekdayMon0 } from "../src/lib/dates";
describe("shared calendar: shifts limit Exam Rescue's daily study (scenario 10)", () => {
  it("after applying the limits, no day plans more revision than fits around shifts and classes", () => {
    const er = emptyData();
    er.setupDone = true;
    er.weekly = [4, 4, 4, 4, 4, 6, 6];
    er.subjects = [{ id: "s", name: "Maths", examDate: addDays(TODAY, 20), ppHours: 2, color: "#2563EB" }];
    er.topics = [{ id: "t", subjectId: "s", name: "Algebra", confidence: 2, importance: 4, estHours: 60, mastered: false, notes: "" }];
    const sb = base();
    sb.prefs.sleepHours = 8;
    sb.prefs.personalHours = 5; // 11 usable hours a day
    sb.commitments = [0, 1, 2, 3, 4].map((wd) => ({ id: id(), name: "School", kind: "class" as const, weekday: wd, start: "08:00", end: "14:00" }));
    sb.shifts = [shift({ date: addDays(TODAY, 1), start: "15:00", end: "20:00" }), shift({ date: addDays(TODAY, 3), start: "22:00", end: "06:00" })];
    const raw = (d: string) => er.weekly[weekdayMon0(d)];
    const limits = studyLimits(sb, TODAY, 30, raw);
    expect(Object.keys(limits).length).toBeGreaterThan(0);
    const plan = computePlan({ ...er, exceptions: { ...er.exceptions, ...limits } }, TODAY);
    for (const d of plan.days) {
      const revision = plan.sessions.filter((s) => s.date === d.date).length * plan.sessionLen;
      expect(revision).toBeLessThanOrEqual(studyCap(sb, d.date) + 1e-6);
    }
    // the original plan would have clashed on the shift day
    const before = computePlan(er, TODAY);
    const shiftDay = addDays(TODAY, 1);
    expect(before.sessions.filter((s) => s.date === shiftDay).length).toBeGreaterThan(studyCap(sb, shiftDay));
  });
});
