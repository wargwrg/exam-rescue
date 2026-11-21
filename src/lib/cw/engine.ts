// Coursework Command planning engine.
//
// How a plan is built (deterministic, no AI needed):
//  1. Each assignment's remaining work = the unfinished tasks that are mine (not a teammate's),
//     minus time already logged on them. Milestones ("Submit") take no time.
//  2. Plans aim to finish each assignment by the day BEFORE its due date (the "last work day").
//  3. Daily time = the student's study hours for that day, minus coursework already logged today.
//     When sharing with Exam Rescue, required revision is taken off first (see shared.ts for how
//     coursework may claim up to a set share of a day when a deadline would otherwise be missed).
//  4. Day by day, time is shared out:
//       a. Deadline check (earliest-deadline-first test): if the assignments due soonest need
//          more than 90% of the time left before their deadlines, they are "at risk" and get
//          all the time they need first, earliest deadline first.
//       b. Every other assignment gets its fair daily share, highest priority first: remaining
//          hours spread over the time left before a small finishing buffer, capped at
//          `maxPerDay` hours per assignment. Because the share is spread over the whole window,
//          long projects get steady time from the start instead of being left to the end.
//       c. Any assignment still without time today gets 30 minutes if time is left.
//     Leftover time stays free (or goes back to Exam Rescue as extra review).
//  5. Inside an assignment, tasks run in order: a task can only start once the tasks it depends on
//     are finished; among ready tasks, higher priority goes first, then list order.
//  6. Anything that cannot fit before the last work day is reported as a shortfall.
//
// Priority score (0–100), used for labels and tie-breaks:
//   35% deadline urgency   (1 when due within a day, falling to 0 at 21+ days)
//   35% time pressure      (remaining hours ÷ study time available before the last work day)
//   15% importance         (the student's 1–5 rating)
//   15% progress lag       (share of the time window already used minus share of the work done)
// Labels: Critical ≥ 65 (or overdue, due within a day, or work that won't fit), High ≥ 45,
// Medium ≥ 25, otherwise Low. Finished or submitted work is "Completed".
import type { ISODate } from "../types";
import { addDays, diffDays, isValidISO, weekdayMon0 } from "../dates";
import type { Assignment, CwData, CwTask } from "./types";

export type CwLabel = "Critical" | "High" | "Medium" | "Low" | "Completed";
export type ProgressStatus = "Not started" | "In progress" | "Ready to submit" | "Submitted" | "Archived" | "Overdue";
export type Urgency = "overdue" | "24h" | "3d" | "7d" | null;

export interface SharedTime {
  /** All study hours available on this date (Exam Rescue's study time). */
  available(date: ISODate): number;
  /** Hours of required Exam Rescue revision planned on this date. */
  revision(date: ISODate): number;
  /** Share of each day's hours coursework may use even if revision wants them (0 = only spare time). */
  minShare?: number;
}

export interface CwSession {
  key: string; // "date|taskId", used to stop the same session being logged twice
  date: ISODate;
  assignmentId: string;
  taskId: string;
  hours: number;
}

export interface TaskInfo {
  task: CwTask;
  assignmentId: string;
  logged: number;
  remaining: number;
  plannedHours: number;
  firstDate: ISODate | null;
  lastDate: ISODate | null;
  blocked: boolean; // waiting for unfinished tasks it depends on
  pastTarget: boolean; // target date has passed and it isn't done
  missesTarget: boolean; // planned to finish after its target date
  mine: boolean;
}

export interface AssignmentMetrics {
  assignment: Assignment;
  active: boolean;
  issue: string | null;
  tasksTotal: number;
  tasksDone: number;
  pctTasks: number;
  totalHours: number;
  hoursLogged: number;
  remaining: number;
  pctHours: number;
  daysLeft: number | null;
  hoursLeft: number | null;
  lastWorkDay: ISODate | null;
  overdue: boolean;
  urgency: Urgency;
  score: number;
  scoreParts: { urgency: number; pressure: number; importance: number; lag: number };
  label: CwLabel;
  status: ProgressStatus;
  atRisk: boolean;
  shortfall: number;
  scheduledHours: number;
  plannedFinish: ISODate | null;
  perDayNeeded: number;
  nextTask: CwTask | null;
}

export interface CwDay {
  date: ISODate;
  available: number; // hours coursework may use (after revision and today's logs)
  revision: number; // required Exam Rescue revision (shared mode)
  scheduled: number;
}

export interface CwWarning {
  level: "red" | "amber" | "blue";
  kind: "overdue" | "due24h" | "due3d" | "due7d" | "shortfall" | "behind" | "target" | "issue";
  text: string;
  assignmentId?: string;
}

export interface CwPlan {
  today: ISODate;
  shared: boolean;
  assignments: AssignmentMetrics[];
  byId: Map<string, AssignmentMetrics>;
  tasks: Map<string, TaskInfo>;
  sessions: CwSession[];
  days: CwDay[];
  warnings: CwWarning[];
  nextDeadline: AssignmentMetrics | null;
  totals: {
    active: number;
    completed: number;
    dueThisWeek: number;
    overdue: number;
    remaining: number;
    scheduledThisWeek: number;
    availableThisWeek: number;
    loggedThisWeek: number;
    deficit: number;
    completionPct: number;
  };
}

const EPS = 1e-6;
const MIN_HORIZON = 42;
const MAX_HORIZON = 400;
const SLOT = 0.5;

const q4 = (x: number) => Math.ceil(x * 4 - EPS) / 4; // round up to 15 minutes
const half = (x: number) => Math.ceil(x * 2 - EPS) / 2; // round up to 30 minutes
const floorHalf = (x: number) => Math.floor(x * 2 + EPS) / 2;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const round1 = (x: number) => Math.round(x * 10 + 1e-9) / 10;
const dur = (h: number) => {
  const mins = Math.round(h * 60);
  if (mins < 60) return `${mins} min`;
  const hh = Math.floor(mins / 60), mm = mins % 60;
  return mm ? `${hh}h ${mm}m` : `${hh}h`;
};
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);

export function minutesOf(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || "");
  if (!m) return 23 * 60 + 59;
  return clamp(Number(m[1]), 0, 23) * 60 + clamp(Number(m[2]), 0, 59);
}

/** Orders tasks so dependencies come first; among ready tasks, higher priority then list order. */
export function orderTasks(tasks: CwTask[]): { order: CwTask[]; cycle: boolean } {
  const ids = new Set(tasks.map((t) => t.id));
  const placed = new Set<string>();
  const out: CwTask[] = [];
  let cycle = false;
  while (out.length < tasks.length) {
    let best: CwTask | null = null;
    let bestIdx = -1;
    tasks.forEach((t, idx) => {
      if (placed.has(t.id)) return;
      const ready = t.dependsOn.every((d) => !ids.has(d) || d === t.id || placed.has(d));
      if (!ready) return;
      if (!best || t.priority > best.priority || (t.priority === best.priority && idx < bestIdx)) {
        best = t;
        bestIdx = idx;
      }
    });
    if (!best) {
      // circular dependencies: fall back to list order for whatever is left
      cycle = true;
      for (const t of tasks) if (!placed.has(t.id)) {
        placed.add(t.id);
        out.push(t);
      }
      break;
    }
    placed.add((best as CwTask).id);
    out.push(best);
  }
  return { order: out, cycle };
}

export function computeCwPlan(cw: CwData, today: ISODate, opts: { nowMinutes?: number; shared?: SharedTime | null } = {}): CwPlan {
  const nowMin = opts.nowMinutes ?? 0;
  const shared = opts.shared ?? null;
  const maxPerDay = cw.prefs.maxPerDay > 0 ? cw.prefs.maxPerDay : 3;

  // ---- logs
  const loggedByTask = new Map<string, number>();
  const loggedByAssignment = new Map<string, number>();
  let loggedToday = 0;
  const weekStartDate = addDays(today, -weekdayMon0(today));
  const weekEnd = addDays(weekStartDate, 6);
  let loggedThisWeek = 0;
  for (const l of cw.logs) {
    const h = num(l.hours);
    if (l.taskId) loggedByTask.set(l.taskId, (loggedByTask.get(l.taskId) ?? 0) + h);
    loggedByAssignment.set(l.assignmentId, (loggedByAssignment.get(l.assignmentId) ?? 0) + h);
    if (l.date === today) loggedToday += h;
    if (l.date >= weekStartDate && l.date <= today) loggedThisWeek += h;
  }

  // ---- per-assignment basics
  interface Work {
    m: AssignmentMetrics;
    queue: { task: CwTask; rem: number }[];
    startIdx: number;
    lwIdx: number;
    targetIdx: number;
    rem: number;
  }
  const tasks = new Map<string, TaskInfo>();
  const metrics: AssignmentMetrics[] = [];
  const work: Work[] = [];
  let horizonEnd = addDays(today, MIN_HORIZON - 1);

  for (const a of cw.assignments) {
    const valid = a.title.trim() !== "" && isValidISO(a.dueDate);
    const active = valid && a.status === "active";
    const mineAll = a.tasks.filter((t) => t.ownerId === null);
    // An assignment with no tasks is treated as one block of work.
    const mine: CwTask[] =
      a.tasks.length === 0 && num(a.estHours) > 0
        ? [{ id: `${a.id}:work`, name: "Work on this assignment", estHours: a.estHours, targetDate: "", done: false, doneAt: null, priority: 2, dependsOn: [], ownerId: null }]
        : mineAll;
    const { order, cycle } = orderTasks(mine);
    const doneIds = new Set(a.tasks.filter((t) => t.done).map((t) => t.id));

    let totalHours = 0;
    let remaining = 0;
    const queue: { task: CwTask; rem: number }[] = [];
    for (const t of a.tasks.length ? a.tasks : mine) {
      const est = num(t.estHours);
      const logged = loggedByTask.get(t.id) ?? 0;
      const isMine = t.ownerId === null;
      let rem = 0;
      if (isMine && !t.done && est > 0) rem = logged >= est ? 0.5 : q4(est - logged);
      if (isMine) {
        totalHours += est;
        remaining += rem;
      }
      tasks.set(t.id, {
        task: t,
        assignmentId: a.id,
        logged,
        remaining: rem,
        plannedHours: 0,
        firstDate: null,
        lastDate: null,
        blocked: t.dependsOn.some((d) => !doneIds.has(d) && a.tasks.some((x) => x.id === d)),
        pastTarget: !t.done && isValidISO(t.targetDate) && t.targetDate < today,
        missesTarget: false,
        mine: isMine,
      });
    }
    for (const t of order) {
      const info = tasks.get(t.id)!;
      if (info.remaining > EPS) queue.push({ task: t, rem: info.remaining });
    }

    const daysLeft = valid ? diffDays(a.dueDate, today) : null;
    const hoursLeft = valid ? (daysLeft as number) * 24 + (minutesOf(a.dueTime) - nowMin) / 60 : null;
    const overdue = active && hoursLeft !== null && hoursLeft < 0;
    const lastWorkDay = valid ? ((daysLeft as number) >= 1 ? addDays(a.dueDate, -1) : today) : null;
    const tasksTotal = a.tasks.length;
    const tasksDone = a.tasks.filter((t) => t.done).length;
    const allMineDone = remaining <= EPS && mine.length > 0 && mine.every((t) => t.done || num(t.estHours) === 0);

    let status: ProgressStatus;
    if (a.status === "submitted") status = "Submitted";
    else if (a.status === "archived") status = "Archived";
    else if (overdue) status = "Overdue";
    else if (allMineDone || (tasksTotal > 0 && tasksDone === tasksTotal)) status = "Ready to submit";
    else if (tasksDone > 0 || (loggedByAssignment.get(a.id) ?? 0) > 0) status = "In progress";
    else status = "Not started";

    let urgency: Urgency = null;
    if (active && hoursLeft !== null) {
      if (hoursLeft < 0) urgency = "overdue";
      else if (hoursLeft <= 24) urgency = "24h";
      else if (hoursLeft <= 72) urgency = "3d";
      else if (hoursLeft <= 168) urgency = "7d";
    }

    let issue: string | null = null;
    if (!a.title.trim()) issue = "Add a title";
    else if (!isValidISO(a.dueDate)) issue = "Add a valid due date";
    else if (cycle) issue = "Some tasks depend on each other in a loop. Check the task dependencies.";
    else if (active && mine.length === 0) issue = "Add tasks or an estimate so it can be planned";
    else if (a.startDate && isValidISO(a.startDate) && a.startDate > a.dueDate) issue = "Start date is after the due date";

    const m: AssignmentMetrics = {
      assignment: a,
      active,
      issue,
      tasksTotal,
      tasksDone,
      pctTasks: tasksTotal ? Math.round((tasksDone / tasksTotal) * 100) : 0,
      totalHours,
      hoursLogged: loggedByAssignment.get(a.id) ?? 0,
      remaining: active ? remaining : 0,
      pctHours: a.status === "submitted" ? 100 : totalHours > 0 ? Math.round(clamp(1 - remaining / Math.max(totalHours, remaining), 0, 1) * 100) : tasksTotal && tasksDone === tasksTotal ? 100 : 0,
      daysLeft,
      hoursLeft,
      lastWorkDay,
      overdue,
      urgency,
      score: 0,
      scoreParts: { urgency: 0, pressure: 0, importance: 0, lag: 0 },
      label: "Low",
      status,
      atRisk: false,
      shortfall: 0,
      scheduledHours: 0,
      plannedFinish: null,
      perDayNeeded: 0,
      nextTask: queue[0]?.task ?? null,
    };
    metrics.push(m);

    if (active && lastWorkDay) {
      if (lastWorkDay > horizonEnd) horizonEnd = lastWorkDay;
      const startDay = a.startDate && isValidISO(a.startDate) && a.startDate > today ? a.startDate : today;
      const lwIdx = Math.max(0, diffDays(lastWorkDay, today));
      const startIdx = Math.min(diffDays(startDay, today), lwIdx);
      const span = lwIdx - startIdx;
      const buffer = span >= 14 ? Math.min(5, Math.floor(span * 0.15)) : span >= 4 ? 1 : 0;
      work.push({ m, queue, startIdx, lwIdx, targetIdx: lwIdx - buffer, rem: remaining });
    }
  }

  // ---- daily capacity
  const N = Math.min(MAX_HORIZON, diffDays(horizonEnd, today) + 1);
  const cap: number[] = [];
  const rev: number[] = [];
  const dates: ISODate[] = [];
  for (let i = 0; i < N; i++) {
    const date = addDays(today, i);
    let total: number;
    let r = 0;
    if (shared) {
      total = num(shared.available(date));
      r = num(shared.revision(date));
    } else {
      total = date in cw.exceptions ? num(cw.exceptions[date]) : num(cw.weekly[weekdayMon0(date)]);
    }
    let c = Math.max(0, total - r);
    if (shared?.minShare) c = Math.min(total, Math.max(c, floorHalf(total * shared.minShare)));
    if (i === 0) c = Math.max(0, c - loggedToday);
    dates.push(date);
    cap.push(floorHalf(c));
    rev.push(r);
  }
  const prefix = [0];
  for (let i = 0; i < N; i++) prefix.push(prefix[i] + cap[i]);
  const capBetween = (i: number, j: number) => (j < i ? 0 : prefix[Math.min(j, N - 1) + 1] - prefix[Math.max(0, i)]);

  // ---- priority scores (before scheduling)
  for (const w of work) {
    const a = w.m.assignment;
    const daysLeft = w.m.daysLeft ?? 0;
    const U = clamp(1 - (daysLeft - 1) / 20, 0, 1);
    const capUntil = capBetween(0, w.lwIdx);
    const P = w.rem <= EPS ? 0 : capUntil > EPS ? Math.min(1, w.rem / capUntil) : 1;
    const I = (clamp(a.importance, 1, 5) - 1) / 4;
    const startRef = a.startDate && isValidISO(a.startDate) ? a.startDate : (a.createdAt || "").slice(0, 10);
    const span = isValidISO(startRef) ? diffDays(a.dueDate, startRef) : 0;
    const elapsed = span > 0 ? clamp(diffDays(today, startRef) / span, 0, 1) : 1;
    const progress = w.m.totalHours > 0 ? clamp(1 - w.rem / Math.max(w.m.totalHours, w.rem), 0, 1) : 0;
    const lag = Math.max(0, elapsed - progress);
    const parts = { urgency: round1(35 * U), pressure: round1(35 * P), importance: round1(15 * I), lag: round1(15 * lag) };
    w.m.scoreParts = parts;
    w.m.score = round1(parts.urgency + parts.pressure + parts.importance + parts.lag);
    const workDays = cap.slice(0, w.lwIdx + 1).filter((c) => c > 0).length;
    w.m.perDayNeeded = w.rem > 0 ? round1(w.rem / Math.max(1, workDays)) : 0;
  }

  // ---- scheduling
  const sessions: CwSession[] = [];
  const sessionAt = new Map<string, CwSession>();
  for (let i = 0; i < N; i++) {
    const c = cap[i];
    if (c <= EPS) continue;
    const act = work.filter((w) => w.rem > EPS && w.startIdx <= i && i <= w.lwIdx);
    if (!act.length) continue;

    // earliest-deadline-first feasibility test
    const edf = [...act].sort((x, y) => x.lwIdx - y.lwIdx || y.m.score - x.m.score);
    const risk = new Set<Work>();
    let cum = 0;
    edf.forEach((w, k) => {
      cum += w.rem;
      if (cum > 0.9 * capBetween(i, w.lwIdx) + EPS) for (let j = 0; j <= k; j++) risk.add(edf[j]);
    });

    const quota = new Map<Work, number>();
    for (const w of act) {
      if (risk.has(w)) {
        quota.set(w, w.rem);
        continue;
      }
      const t = w.targetIdx >= i ? w.targetIdx : w.lwIdx;
      const capT = capBetween(i, t);
      let qv = capT > EPS ? half((w.rem * c) / capT) : w.rem;
      qv = Math.min(qv, maxPerDay, w.rem);
      quota.set(w, Math.max(Math.min(SLOT, w.rem), qv));
    }

    const alloc = new Map<Work, number>();
    let left = c;
    const give = (w: Work, upTo: number) => {
      const have = alloc.get(w) ?? 0;
      const g = Math.min(upTo - have, left, w.rem - have);
      if (g > EPS) {
        alloc.set(w, have + g);
        left -= g;
      }
    };
    for (const w of edf) if (risk.has(w)) give(w, quota.get(w)!);
    const rest = act.filter((w) => !risk.has(w)).sort((x, y) => y.m.score - x.m.score || x.lwIdx - y.lwIdx);
    for (const w of rest) give(w, quota.get(w)!);
    for (const w of rest) if (!alloc.get(w)) give(w, Math.min(SLOT, quota.get(w)!));

    for (const w of act) {
      let h = alloc.get(w) ?? 0;
      if (h <= EPS) continue;
      w.rem -= h;
      if (risk.has(w)) w.m.atRisk = true;
      while (h > EPS && w.queue.length) {
        const head = w.queue[0];
        const take = Math.min(h, head.rem);
        const key = `${dates[i]}|${head.task.id}`;
        const existing = sessionAt.get(key);
        if (existing) existing.hours += take;
        else {
          const s: CwSession = { key, date: dates[i], assignmentId: w.m.assignment.id, taskId: head.task.id, hours: take };
          sessions.push(s);
          sessionAt.set(key, s);
        }
        head.rem -= take;
        h -= take;
        if (head.rem <= EPS) w.queue.shift();
      }
    }
  }

  // ---- results per task / assignment
  for (const s of sessions) {
    s.hours = Math.round(s.hours * 100) / 100;
    const info = tasks.get(s.taskId);
    if (info) {
      info.plannedHours += s.hours;
      if (!info.firstDate) info.firstDate = s.date;
      info.lastDate = s.date;
    }
    const m = metrics.find((x) => x.assignment.id === s.assignmentId)!;
    m.scheduledHours += s.hours;
    if (!m.plannedFinish || s.date > m.plannedFinish) m.plannedFinish = s.date;
  }
  for (const info of tasks.values()) {
    if (isValidISO(info.task.targetDate) && info.lastDate && info.lastDate > info.task.targetDate) info.missesTarget = true;
  }
  for (const w of work) {
    w.m.shortfall = Math.max(0, Math.round(w.rem * 100) / 100);
    if (w.m.shortfall > EPS) w.m.plannedFinish = null;
  }
  for (const m of metrics) {
    if (m.assignment.status !== "active") m.label = "Completed";
    else if (!m.active) m.label = "Low"; // can't be planned yet (missing title or date)
    else if (m.remaining <= EPS) m.label = m.overdue ? "Critical" : m.status === "Ready to submit" ? "Completed" : "Low";
    else if (m.overdue || (m.daysLeft !== null && m.daysLeft <= 1) || m.shortfall > EPS || m.score >= 65) m.label = "Critical";
    else if (m.score >= 45) m.label = "High";
    else if (m.score >= 25) m.label = "Medium";
    else m.label = "Low";
  }

  // ---- days
  const days: CwDay[] = dates.map((date, i) => ({ date, available: cap[i], revision: rev[i], scheduled: 0 }));
  const dayIdx = new Map(dates.map((d, i) => [d, i]));
  for (const s of sessions) days[dayIdx.get(s.date)!].scheduled += s.hours;

  // ---- warnings
  const warnings: CwWarning[] = [];
  const nameOf = (m: AssignmentMetrics) => m.assignment.title;
  const when = (h: number) => (h < 1 ? "less than an hour" : h < 24 ? `${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"}` : `${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? "" : "s"}`);
  for (const m of metrics) {
    if (!m.active) continue;
    const id = m.assignment.id;
    if (m.urgency === "overdue")
      warnings.push({ level: "red", kind: "overdue", assignmentId: id, text: `${nameOf(m)} was due ${when(-(m.hoursLeft ?? 0))} ago. Mark it submitted, or change the due date if you have an extension.` });
    else if (m.urgency === "24h" && m.status !== "Ready to submit") warnings.push({ level: "red", kind: "due24h", assignmentId: id, text: `${nameOf(m)} is due in ${when(m.hoursLeft ?? 0)}.` });
    else if (m.urgency === "24h") warnings.push({ level: "amber", kind: "due24h", assignmentId: id, text: `${nameOf(m)} is due in ${when(m.hoursLeft ?? 0)}. All tasks are done, so remember to submit it.` });
    else if (m.urgency === "3d") warnings.push({ level: "amber", kind: "due3d", assignmentId: id, text: `${nameOf(m)} is due in ${when(m.hoursLeft ?? 0)}.` });
    else if (m.urgency === "7d") warnings.push({ level: "blue", kind: "due7d", assignmentId: id, text: `${nameOf(m)} is due in ${when(m.hoursLeft ?? 0)}.` });
    if (m.shortfall > EPS)
      warnings.push({ level: "red", kind: "shortfall", assignmentId: id, text: `Not enough time: ${dur(m.shortfall)} of ${nameOf(m)} won't fit before the deadline. Add study time, trim tasks or start earlier.` });
    const behind = [...tasks.values()].filter((t) => t.assignmentId === id && t.pastTarget);
    if (behind.length)
      warnings.push({ level: "amber", kind: "behind", assignmentId: id, text: `${nameOf(m)}: ${behind.length} task${behind.length > 1 ? "s are" : " is"} past your target date (${behind[0].task.name}${behind.length > 1 ? "…" : ""}).` });
    const late = [...tasks.values()].filter((t) => t.assignmentId === id && !t.pastTarget && t.missesTarget);
    if (late.length) warnings.push({ level: "blue", kind: "target", assignmentId: id, text: `${nameOf(m)}: “${late[0].task.name}” is planned after your target date for it.` });
    if (m.issue) warnings.push({ level: "amber", kind: "issue", assignmentId: id, text: `${nameOf(m) || "An assignment"}: ${m.issue}.` });
  }
  const order = { red: 0, amber: 1, blue: 2 };
  warnings.sort((a, b) => order[a.level] - order[b.level]);

  // ---- totals
  const activeM = metrics.filter((m) => m.active);
  const within = (d: ISODate) => d >= today && d <= weekEnd;
  let doneHours = 0;
  let allHours = 0;
  for (const m of metrics) {
    if (m.assignment.status === "archived") continue;
    if (m.assignment.status === "submitted") {
      doneHours += Math.max(1, m.totalHours);
      allHours += Math.max(1, m.totalHours);
    } else if (m.active) {
      const t = Math.max(m.totalHours, m.remaining);
      allHours += t;
      doneHours += t - m.remaining;
    }
  }
  let nextDeadline: AssignmentMetrics | null = null;
  for (const m of activeM) {
    if (m.overdue || m.hoursLeft === null) continue;
    if (!nextDeadline || (m.hoursLeft ?? 0) < (nextDeadline.hoursLeft ?? 0)) nextDeadline = m;
  }

  return {
    today,
    shared: !!shared,
    assignments: metrics,
    byId: new Map(metrics.map((m) => [m.assignment.id, m])),
    tasks,
    sessions,
    days,
    warnings,
    nextDeadline,
    totals: {
      active: activeM.length,
      completed: metrics.filter((m) => m.assignment.status === "submitted").length,
      dueThisWeek: activeM.filter((m) => within(m.assignment.dueDate)).length,
      overdue: activeM.filter((m) => m.overdue).length,
      remaining: round1(activeM.reduce((s, m) => s + m.remaining, 0)),
      scheduledThisWeek: round1(sessions.filter((s) => within(s.date)).reduce((a, s) => a + s.hours, 0)),
      availableThisWeek: round1(days.filter((d) => within(d.date)).reduce((a, d) => a + d.available, 0)),
      loggedThisWeek: round1(loggedThisWeek),
      deficit: round1(work.reduce((s, w) => s + w.m.shortfall, 0)),
      completionPct: allHours > 0 ? Math.round((doneHours / allHours) * 100) : 0,
    },
  };
}

/** Colour for a subject/module name: matches an Exam Rescue subject of the same name when there is one. */
export function subjectColor(name: string, examSubjects: { name: string; color: string }[] = []): string {
  const hit = examSubjects.find((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase());
  if (hit) return hit.color;
  const palette = ["#2563EB", "#7C3AED", "#0891B2", "#DB2777", "#EA580C", "#16A34A", "#CA8A04", "#475569"];
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}
