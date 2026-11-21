import { describe, expect, it } from "vitest";
import { computeCwPlan, orderTasks, type CwPlan } from "../src/lib/cw/engine";
import { examPlanWithCoursework, planTogether, sharedFromExamRescue } from "../src/lib/cw/shared";
import { buildTasks } from "../src/lib/cw/templates";
import { emptyCw, normalizeCw, type Assignment, type AssignmentType, type CwData } from "../src/lib/cw/types";
import { computePlan } from "../src/lib/engine";
import { emptyData, type AppData } from "../src/lib/types";
import { addDays, diffDays } from "../src/lib/dates";

const TODAY = "2026-11-18"; // a Wednesday
let n = 0;
const id = () => `id${++n}`;

function asg(p: { title: string; due: string; est: number; type?: AssignmentType; importance?: number; start?: string; dueTime?: string }): Assignment {
  const type = p.type ?? "other";
  return {
    id: id(),
    title: p.title,
    subject: "Business",
    type,
    description: "",
    startDate: p.start ?? "",
    dueDate: p.due,
    dueTime: p.dueTime ?? "23:59",
    estHours: p.est,
    importance: p.importance ?? 3,
    weight: null,
    status: "active",
    notes: "",
    tasks: buildTasks(type, p.est, id),
    members: [],
    createdAt: `${TODAY}T09:00:00Z`,
    submittedAt: null,
  };
}

function cwWith(assignments: Assignment[], perDay = 2): CwData {
  const d = emptyCw();
  d.setupDone = true;
  d.assignments = assignments;
  d.weekly = [perDay, perDay, perDay, perDay, perDay, perDay, perDay];
  return d;
}

/** Checks the rules every plan must follow. */
function checkInvariants(cw: CwData, plan: CwPlan, capOf?: (date: string) => number) {
  // never more work on a day than the time available
  for (const d of plan.days) expect(d.scheduled).toBeLessThanOrEqual(d.available + 1e-6);
  if (capOf) for (const d of plan.days) expect(d.scheduled).toBeLessThanOrEqual(capOf(d.date) + 1e-6);
  for (const s of plan.sessions) {
    expect(s.hours).toBeGreaterThan(0);
    const m = plan.byId.get(s.assignmentId)!;
    // nothing before today, the start date, or after the last work day
    expect(s.date >= TODAY).toBe(true);
    expect(s.date <= m.lastWorkDay!).toBe(true);
    if (m.assignment.startDate) expect(s.date >= m.assignment.startDate || m.assignment.startDate > m.lastWorkDay!).toBe(true);
    // dependencies: every task this one depends on is finished on or before this day
    const t = m.assignment.tasks.find((x) => x.id === s.taskId);
    if (t) {
      for (const dep of t.dependsOn) {
        const di = plan.tasks.get(dep)!;
        if (di.remaining > 0) expect(di.lastDate !== null && di.lastDate <= s.date).toBe(true);
      }
      expect(t.ownerId).toBeNull();
      expect(t.estHours).toBeGreaterThan(0);
    }
  }
  // scheduled + shortfall = remaining, for each active assignment
  for (const m of plan.assignments) {
    if (!m.active) continue;
    expect(Math.abs(m.scheduledHours + m.shortfall - m.remaining)).toBeLessThan(0.02);
  }
  // no duplicate session keys
  expect(new Set(plan.sessions.map((s) => s.key)).size).toBe(plan.sessions.length);
}

const hoursOn = (plan: CwPlan, aId: string, from: string, to: string) =>
  plan.sessions.filter((s) => s.assignmentId === aId && s.date >= from && s.date <= to).reduce((a, s) => a + s.hours, 0);

describe("templates", () => {
  it("splits the estimate across milestones and keeps Submit as a zero-hour milestone", () => {
    const t = buildTasks("essay", 12, id);
    expect(t).toHaveLength(10);
    expect(t[t.length - 1].name).toBe("Submit");
    expect(t[t.length - 1].estHours).toBe(0);
    const sum = t.reduce((a, x) => a + x.estHours, 0);
    expect(Math.abs(sum - 12)).toBeLessThanOrEqual(1);
    expect(t[8].dependsOn).toHaveLength(4); // proofread waits for all writing
  });
  it("orders tasks by dependency, then priority, then list order", () => {
    const t = buildTasks("other", 6, id);
    t[2].priority = 3; // high-priority review still waits for "Do the work"
    const o = orderTasks(t).order.map((x) => x.name);
    expect(o).toEqual(["Plan", "Do the work", "Review and polish", "Submit"]);
    const free = buildTasks("other", 6, id).map((x) => ({ ...x, dependsOn: [] }));
    free[2].priority = 3;
    expect(orderTasks(free).order[0].name).toBe("Review and polish");
  });
  it("flags circular dependencies instead of hanging", () => {
    const t = buildTasks("other", 6, id);
    t[0].dependsOn = [t[2].id];
    const r = orderTasks(t);
    expect(r.cycle).toBe(true);
    expect(r.order).toHaveLength(4);
  });
});

describe("scenario 1: five assignments with different deadlines", () => {
  const list = [
    asg({ title: "Essay", due: addDays(TODAY, 6), est: 8, type: "essay" }),
    asg({ title: "Report", due: addDays(TODAY, 12), est: 10, type: "report" }),
    asg({ title: "Slides", due: addDays(TODAY, 9), est: 5, type: "presentation" }),
    asg({ title: "Project", due: addDays(TODAY, 30), est: 20, type: "research", start: addDays(TODAY, 3) }),
    asg({ title: "Lab write-up", due: addDays(TODAY, 4), est: 3, type: "other", importance: 5 }),
  ];
  const cw = cwWith(list, 3);
  const plan = computeCwPlan(cw, TODAY);
  it("plans everything before each deadline", () => {
    checkInvariants(cw, plan);
    expect(plan.totals.deficit).toBe(0);
    for (const m of plan.assignments) expect(m.plannedFinish! < m.assignment.dueDate).toBe(true);
  });
  it("respects the project's start date", () => {
    const proj = plan.assignments.find((m) => m.assignment.title === "Project")!;
    expect(plan.sessions.filter((s) => s.assignmentId === proj.assignment.id).every((s) => s.date >= addDays(TODAY, 3))).toBe(true);
  });
  it("gives the nearest deadlines the most time this week", () => {
    const lab = plan.assignments.find((m) => m.assignment.title === "Lab write-up")!;
    expect(lab.plannedFinish! <= addDays(TODAY, 3)).toBe(true);
    expect(["Critical", "High"]).toContain(lab.label);
  });
});

describe("scenario 2 & 3: busy week and not enough time", () => {
  it("several deadlines in the same week all fit when there is time", () => {
    const list = [1, 2, 3].map((k) => asg({ title: `A${k}`, due: addDays(TODAY, 5 + k % 2), est: 4 }));
    const cw = cwWith(list, 4);
    const plan = computeCwPlan(cw, TODAY);
    checkInvariants(cw, plan);
    expect(plan.totals.deficit).toBe(0);
  });
  it("reports a shortfall and a red warning when work exceeds available hours", () => {
    const list = [asg({ title: "Huge", due: addDays(TODAY, 3), est: 20 }), asg({ title: "Small", due: addDays(TODAY, 2), est: 2 })];
    const cw = cwWith(list, 2);
    const plan = computeCwPlan(cw, TODAY);
    checkInvariants(cw, plan);
    expect(plan.totals.deficit).toBeGreaterThan(10);
    const huge = plan.assignments.find((m) => m.assignment.title === "Huge")!;
    expect(huge.label).toBe("Critical");
    expect(huge.plannedFinish).toBeNull();
    expect(plan.warnings.some((w) => w.kind === "shortfall" && w.level === "red")).toBe(true);
    // the earlier deadline is protected first
    const small = plan.assignments.find((m) => m.assignment.title === "Small")!;
    expect(small.shortfall).toBe(0);
  });
});

describe("brief example: Economics / Marketing / Accounting", () => {
  const econ = asg({ title: "Economics essay", due: addDays(TODAY, 3), est: 6 });
  const mkt = asg({ title: "Marketing presentation", due: addDays(TODAY, 10), est: 4 });
  const acc = asg({ title: "Accounting project", due: addDays(TODAY, 20), est: 15 });
  it("puts Economics first and labels the three sensibly", () => {
    const plan = computeCwPlan(cwWith([econ, mkt, acc], 3), TODAY);
    const [e, m, a] = [econ, mkt, acc].map((x) => plan.byId.get(x.id)!);
    expect(e.score).toBeGreaterThan(m.score);
    expect(m.score).toBeGreaterThan(a.score);
    expect(["Critical", "High"]).toContain(e.label);
    expect(["Medium", "Low"]).toContain(m.label);
    expect(e.shortfall).toBe(0);
    // Economics gets the most time in its window...
    expect(hoursOn(plan, econ.id, TODAY, addDays(TODAY, 2))).toBeCloseTo(6, 5);
    // ...but the longer projects are not ignored
    expect(hoursOn(plan, mkt.id, TODAY, addDays(TODAY, 2))).toBeGreaterThan(0);
    expect(hoursOn(plan, acc.id, TODAY, addDays(TODAY, 2))).toBeGreaterThan(0);
    checkInvariants(cwWith([econ, mkt, acc], 3), plan);
  });
  it("when time is tight, the essay gets everything it needs first", () => {
    const plan = computeCwPlan(cwWith([econ, mkt, acc], 2), TODAY);
    expect(plan.byId.get(econ.id)!.shortfall).toBe(0);
    expect(plan.byId.get(econ.id)!.label).toBe("Critical");
    expect(hoursOn(plan, econ.id, TODAY, addDays(TODAY, 2))).toBeCloseTo(6, 5);
    expect(plan.totals.deficit).toBe(0);
  });
});

describe("scenarios 4–8: changes re-plan correctly", () => {
  const base = () => [asg({ title: "Essay", due: addDays(TODAY, 14), est: 12, type: "essay" }), asg({ title: "Other", due: addDays(TODAY, 8), est: 6 })];

  it("4/7: finishing a task early removes it and unblocks the next one", () => {
    const list = base();
    const before = computeCwPlan(cwWith(list), TODAY);
    const first = list[0].tasks[0];
    expect(before.tasks.get(list[0].tasks[1].id)!.blocked).toBe(true);
    first.done = true;
    first.doneAt = TODAY;
    const after = computeCwPlan(cwWith(list), TODAY);
    expect(after.sessions.some((s) => s.taskId === first.id)).toBe(false);
    expect(after.tasks.get(list[0].tasks[1].id)!.blocked).toBe(false);
    expect(after.byId.get(list[0].id)!.remaining).toBeLessThan(before.byId.get(list[0].id)!.remaining);
  });

  it("5: changing a deadline moves the work", () => {
    const list = base();
    list[0].dueDate = addDays(TODAY, 5);
    const cw = cwWith(list, 4);
    const plan = computeCwPlan(cw, TODAY);
    checkInvariants(cw, plan);
    expect(plan.byId.get(list[0].id)!.plannedFinish! <= addDays(TODAY, 4)).toBe(true);
  });

  it("6: deleting an assignment frees its time", () => {
    const list = base();
    const plan = computeCwPlan(cwWith(list.slice(1)), TODAY);
    expect(plan.sessions.every((s) => s.assignmentId === list[1].id)).toBe(true);
  });

  it("8: logging time reduces the remaining work and today's free time, without double counting", () => {
    const list = base();
    const cw = cwWith(list, 3);
    const t = list[1].tasks[1]; // "Do the work"
    const before = computeCwPlan(cw, TODAY);
    cw.logs.push({ id: "l1", date: TODAY, assignmentId: list[1].id, taskId: t.id, hours: 1.5, notes: "", sessionKey: `${TODAY}|${t.id}` });
    const after = computeCwPlan(cw, TODAY);
    expect(after.tasks.get(t.id)!.remaining).toBeCloseTo(before.tasks.get(t.id)!.remaining - 1.5, 5);
    expect(after.days[0].available).toBe(before.days[0].available - 1.5);
    // logged more than estimated but not ticked off: keep 30 minutes to wrap up
    cw.logs.push({ id: "l2", date: addDays(TODAY, -1), assignmentId: list[1].id, taskId: t.id, hours: 50, notes: "", sessionKey: null });
    expect(computeCwPlan(cw, TODAY).tasks.get(t.id)!.remaining).toBe(0.5);
  });
});

describe("deadlines and warnings", () => {
  it("flags overdue work and work due within 24 hours", () => {
    const late = asg({ title: "Late", due: addDays(TODAY, -1), est: 3 });
    const soon = asg({ title: "Soon", due: addDays(TODAY, 1), est: 1, dueTime: "09:00" });
    const plan = computeCwPlan(cwWith([late, soon]), TODAY, { nowMinutes: 12 * 60 });
    expect(plan.byId.get(late.id)!.overdue).toBe(true);
    expect(plan.byId.get(late.id)!.label).toBe("Critical");
    expect(plan.byId.get(soon.id)!.urgency).toBe("24h");
    expect(plan.warnings.filter((w) => w.level === "red").length).toBeGreaterThanOrEqual(2);
    expect(plan.sessions.filter((s) => s.assignmentId === late.id).every((s) => s.date === TODAY)).toBe(true);
    expect(plan.totals.overdue).toBe(1);
  });
  it("warns when a task is past its own target date", () => {
    const a = asg({ title: "T", due: addDays(TODAY, 10), est: 4 });
    a.tasks[0].targetDate = addDays(TODAY, -2);
    const plan = computeCwPlan(cwWith([a]), TODAY);
    expect(plan.warnings.some((w) => w.kind === "behind")).toBe(true);
  });
  it("submitted and ready-to-submit work is Completed and not planned", () => {
    const a = asg({ title: "Done", due: addDays(TODAY, 5), est: 4 });
    a.status = "submitted";
    const b = asg({ title: "Ready", due: addDays(TODAY, 5), est: 4 });
    b.tasks.forEach((t) => (t.done = true));
    const plan = computeCwPlan(cwWith([a, b]), TODAY);
    expect(plan.byId.get(a.id)!.label).toBe("Completed");
    expect(plan.byId.get(b.id)!.label).toBe("Completed");
    expect(plan.byId.get(b.id)!.status).toBe("Ready to submit");
    expect(plan.sessions).toHaveLength(0);
    expect(plan.totals.completed).toBe(1);
  });
});

describe("group projects and bad input", () => {
  it("only plans my tasks, not teammates'", () => {
    const a = asg({ title: "Group", due: addDays(TODAY, 10), est: 10, type: "group" });
    a.members = [{ id: "m1", name: "Sam", role: "Slides" }];
    a.tasks[1].ownerId = "m1";
    const plan = computeCwPlan(cwWith([a]), TODAY);
    expect(plan.sessions.some((s) => s.taskId === a.tasks[1].id)).toBe(false);
    expect(plan.tasks.get(a.tasks[1].id)!.mine).toBe(false);
  });
  it("survives broken data", () => {
    const raw = { assignments: [{ id: "x", title: "Bad", dueDate: "2026-13-45", estHours: -5, tasks: [{ id: "t", estHours: NaN, dependsOn: ["missing"] }] }, { id: "y", title: "", dueDate: addDays(TODAY, 3) }], logs: [{ id: "l", hours: -3, assignmentId: "x", date: TODAY }], weekly: [1, 2] };
    const cw = normalizeCw(raw);
    const plan = computeCwPlan(cw, TODAY);
    expect(plan.sessions).toHaveLength(0);
    expect(plan.byId.get("x")!.issue).toMatch(/due date/);
    expect(plan.byId.get("y")!.issue).toMatch(/title/);
    expect(cw.weekly).toHaveLength(7);
    expect(cw.logs[0].hours).toBe(0);
  });
  it("an assignment with no tasks is planned from its estimate", () => {
    const a = asg({ title: "Plain", due: addDays(TODAY, 6), est: 3 });
    a.tasks = [];
    const plan = computeCwPlan(cwWith([a]), TODAY);
    expect(plan.byId.get(a.id)!.scheduledHours).toBeCloseTo(3, 5);
  });
});

// ---------------------------------------------------------------- scenario 9: shared time with Exam Rescue
function examData(): AppData {
  const d = emptyData();
  d.setupDone = true;
  d.weekly = [3, 3, 3, 3, 3, 3, 3];
  d.subjects = [{ id: "s1", name: "Maths", examDate: addDays(TODAY, 21), ppHours: 2, color: "#2563EB" }];
  d.topics = [
    { id: "t1", subjectId: "s1", name: "Algebra", confidence: 2, importance: 4, estHours: 8, mastered: false, notes: "" },
    { id: "t2", subjectId: "s1", name: "Calculus", confidence: 3, importance: 3, estHours: 10, mastered: false, notes: "" },
  ];
  return d;
}

/** Every day: revision sessions + coursework never exceed the student's study hours. */
function checkNoDoubleBooking(er: AppData, examPlan: ReturnType<typeof computePlan>, cwPlanX: CwPlan) {
  for (const d of examPlan.days) {
    const raw = d.date in er.exceptions ? er.exceptions[d.date] : er.weekly[(new Date(d.date + "T00:00:00Z").getUTCDay() + 6) % 7];
    const revision = examPlan.sessions.filter((s) => s.date === d.date).length * examPlan.sessionLen;
    const coursework = cwPlanX.days.find((x) => x.date === d.date)?.scheduled ?? 0;
    expect(revision + coursework).toBeLessThanOrEqual(raw + 1e-6);
  }
}

describe("scenario 9: Exam Rescue and Coursework Command share the same hours", () => {
  it("when coursework fits in spare time, revision keeps every required session", () => {
    const er = examData();
    er.topics = er.topics.map((t) => ({ ...t, estHours: 3 })); // light revision: lots of spare time
    const cw = cwWith([asg({ title: "Essay", due: addDays(TODAY, 10), est: 8, type: "essay" })]);
    const base = computePlan(er, TODAY);
    const r = planTogether(er, cw, TODAY, 600, base);
    expect(r.crunch).toBe(false);
    expect(r.cwPlan.totals.deficit).toBe(0);
    const req = (p: typeof base) => p.sessions.filter((s) => s.kind !== "buffer").length;
    expect(req(r.examPlan)).toBe(req(base));
    expect(r.examPlan.totals.shortfall).toBe(base.totals.shortfall);
    checkNoDoubleBooking(er, r.examPlan, r.cwPlan);
  });

  it("3 free hours with 2 hours of revision: coursework only gets the remaining hour", () => {
    const er = examData();
    const erPlan = computePlan(er, TODAY);
    const fake = {
      ...erPlan,
      days: erPlan.days.map((d) => ({ ...d, capacity: 3, sessions: 3 })),
      sessions: erPlan.days.flatMap((d, i) => [0, 1, 2].map((k) => ({ index: i * 3 + k + 1, date: d.date, dayIndex: i, numInDay: k + 1, subjectId: "s1", topicId: k < 2 ? "t1" : null, kind: (k < 2 ? "revision" : "buffer") as "revision" | "buffer", tight: false }))),
    };
    const cw = cwWith([asg({ title: "Needs 2h", due: addDays(TODAY, 1), est: 2 })]);
    const plan = computeCwPlan(cw, TODAY, { shared: sharedFromExamRescue(er, fake, 0) });
    expect(plan.days[0].revision).toBe(2);
    expect(plan.days[0].available).toBe(1);
    expect(plan.days[0].scheduled).toBe(1);
    expect(plan.days[0].scheduled + plan.days[0].revision).toBeLessThanOrEqual(3);
  });

  it("exam crunch: coursework still gets up to half of each day to meet its deadline, and revision re-plans", () => {
    const er = examData();
    er.topics = er.topics.map((t) => ({ ...t, estHours: 60 })); // revision wants every hour
    const base = computePlan(er, TODAY);
    expect(base.sessions.filter((s) => s.kind === "buffer")).toHaveLength(0);
    const cw = cwWith([asg({ title: "Essay", due: addDays(TODAY, 6), est: 6, type: "essay" })]);
    const r = planTogether(er, cw, TODAY, 600, base);
    expect(r.crunch).toBe(true);
    expect(r.cwPlan.totals.deficit).toBe(0);
    for (const d of r.cwPlan.days) expect(d.scheduled).toBeLessThanOrEqual(1.5 + 1e-6); // half of 3h
    checkNoDoubleBooking(er, r.examPlan, r.cwPlan);
    expect(r.examPlan.totals.shortfall).toBeGreaterThan(base.totals.shortfall); // revision's warning shows the cost
  });

  it("time already logged today counts for both tools", () => {
    const er = examData();
    const cw = cwWith([asg({ title: "Essay", due: addDays(TODAY, 4), est: 6 })]);
    cw.logs.push({ id: "l", date: TODAY, assignmentId: cw.assignments[0].id, taskId: cw.assignments[0].tasks[1].id, hours: 1, notes: "", sessionKey: null });
    const r = planTogether(er, cw, TODAY, 600);
    const today = r.examPlan.days[0];
    const revision = r.examPlan.sessions.filter((s) => s.date === TODAY).length * r.examPlan.sessionLen;
    expect(revision + r.cwPlan.days[0].scheduled + 1).toBeLessThanOrEqual(3 + 1e-6);
    expect(today.date).toBe(TODAY);
  });

  it("no exam plan: nothing changes in Exam Rescue", () => {
    const erPlan = computePlan(emptyData(), TODAY);
    const plan = computeCwPlan(cwWith([asg({ title: "A", due: addDays(TODAY, 5), est: 3 })]), TODAY);
    expect(examPlanWithCoursework(emptyData(), TODAY, plan, erPlan)).toBe(erPlan);
  });
});

// ---------------------------------------------------------------- randomised checks
describe("fuzz: random workloads always give valid plans", () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const types: AssignmentType[] = ["essay", "report", "coursework", "presentation", "research", "group", "other"];
  for (let run = 0; run < 150; run++) {
    it(`run ${run}`, () => {
      const k = 1 + Math.floor(rnd() * 7);
      const list: Assignment[] = [];
      for (let i = 0; i < k; i++) {
        const a = asg({
          title: `A${i}`,
          due: addDays(TODAY, Math.floor(rnd() * 40) - 3),
          est: Math.round(rnd() * 40 * 4) / 4,
          type: types[Math.floor(rnd() * types.length)],
          importance: 1 + Math.floor(rnd() * 5),
          start: rnd() < 0.3 ? addDays(TODAY, Math.floor(rnd() * 10)) : "",
        });
        for (const t of a.tasks) {
          if (rnd() < 0.15) t.done = true;
          if (rnd() < 0.1) t.priority = 3;
        }
        if (rnd() < 0.1) a.status = "submitted";
        list.push(a);
      }
      const cw = cwWith(list, Math.floor(rnd() * 5));
      cw.weekly[Math.floor(rnd() * 7)] = 0;
      if (rnd() < 0.3) cw.exceptions[addDays(TODAY, 2)] = 0;
      if (rnd() < 0.3) cw.logs.push({ id: "l", date: TODAY, assignmentId: list[0].id, taskId: list[0].tasks[0].id, hours: 1, notes: "", sessionKey: null });
      let shared;
      let er: AppData | null = null;
      if (rnd() < 0.4) {
        er = examData();
        er.weekly = cw.weekly.slice() as AppData["weekly"];
        if (rnd() < 0.5) er.topics = er.topics.map((t) => ({ ...t, estHours: 40 }));
        shared = sharedFromExamRescue(er, computePlan(er, TODAY));
        const together = planTogether(er, cw, TODAY, 600);
        checkNoDoubleBooking(er, together.examPlan, together.cwPlan);
      }
      const plan = computeCwPlan(cw, TODAY, { shared, nowMinutes: Math.floor(rnd() * 1440) });
      checkInvariants(cw, plan, shared ? (d) => shared!.available(d) - shared!.revision(d) : undefined);
      for (const m of plan.assignments) if (m.active && m.lastWorkDay) expect(diffDays(m.lastWorkDay, TODAY)).toBeGreaterThanOrEqual(0);
    });
  }
});
