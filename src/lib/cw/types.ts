// Coursework Command: data types.
import type { ISODate } from "../types";

export type AssignmentType = "essay" | "report" | "coursework" | "presentation" | "research" | "dissertation" | "group" | "other";
export type AssignmentStatus = "active" | "submitted" | "archived";
export type TaskPriority = 1 | 2 | 3; // 1 = low, 2 = normal, 3 = high

export interface CwTask {
  id: string;
  name: string;
  estHours: number; // 0 = milestone (e.g. "Submit"), never scheduled
  targetDate: ISODate | ""; // optional personal target, used for "behind schedule" warnings
  done: boolean;
  doneAt: ISODate | null;
  priority: TaskPriority;
  dependsOn: string[]; // ids of tasks in the same assignment that must be finished first
  ownerId: string | null; // null = me; otherwise a group member id (not scheduled for me)
}

export interface Member {
  id: string;
  name: string;
  role: string;
}

export interface Assignment {
  id: string;
  title: string;
  subject: string;
  type: AssignmentType;
  description: string;
  startDate: ISODate | "";
  dueDate: ISODate;
  dueTime: string; // "HH:MM" local time
  estHours: number; // the student's original estimate
  importance: number; // 1–5
  weight: number | null; // % of final grade, optional
  status: AssignmentStatus;
  notes: string;
  tasks: CwTask[];
  members: Member[];
  createdAt: string; // ISO timestamp
  submittedAt: ISODate | null;
}

export interface CwLog {
  id: string;
  date: ISODate;
  assignmentId: string;
  taskId: string | null;
  hours: number;
  notes: string;
  sessionKey: string | null; // "date|taskId" when logged from a planned session, to stop double logging
}

export interface CwPrefs {
  shareWithExamRescue: boolean; // use Exam Rescue's study hours and work around its revision
  maxPerDay: number; // most hours on one assignment per day, unless a deadline is at risk
  crunchShare: number; // when sharing and a deadline won't fit, coursework may use up to this share of a day (0–0.9)
}

export interface CwData {
  version: 1;
  setupDone: boolean;
  assignments: Assignment[];
  logs: CwLog[];
  weekly: [number, number, number, number, number, number, number]; // Mon..Sun hours (used when not sharing)
  exceptions: Record<ISODate, number>;
  prefs: CwPrefs;
}

export function emptyCw(): CwData {
  return {
    version: 1,
    setupDone: false,
    assignments: [],
    logs: [],
    weekly: [2, 2, 2, 2, 2, 3, 3],
    exceptions: {},
    prefs: { shareWithExamRescue: true, maxPerDay: 3, crunchShare: 0.5 },
  };
}

/** Fill in anything missing from older saved data and drop values that would break the planner. */
export function normalizeCw(raw: unknown): CwData {
  const base = emptyCw();
  if (!raw || typeof raw !== "object") return base;
  const d = raw as Partial<CwData>;
  const num = (x: unknown, def = 0) => (typeof x === "number" && Number.isFinite(x) ? x : def);
  const weekly = Array.isArray(d.weekly) && d.weekly.length === 7 ? (d.weekly.map((x) => Math.max(0, Math.min(24, num(x)))) as CwData["weekly"]) : base.weekly;
  return {
    ...base,
    ...d,
    version: 1,
    setupDone: !!d.setupDone,
    weekly,
    exceptions: d.exceptions && typeof d.exceptions === "object" ? d.exceptions : {},
    prefs: { ...base.prefs, ...(d.prefs || {}) },
    logs: Array.isArray(d.logs) ? d.logs.filter((l) => l && typeof l.id === "string").map((l) => ({ ...l, hours: Math.max(0, num(l.hours)), notes: l.notes ?? "", sessionKey: l.sessionKey ?? null, taskId: l.taskId ?? null })) : [],
    assignments: Array.isArray(d.assignments)
      ? d.assignments
          .filter((a) => a && typeof a.id === "string")
          .map((a) => ({
            ...a,
            title: a.title ?? "",
            subject: a.subject ?? "",
            type: a.type ?? "other",
            description: a.description ?? "",
            startDate: a.startDate ?? "",
            dueTime: /^\d{2}:\d{2}$/.test(a.dueTime ?? "") ? a.dueTime : "23:59",
            estHours: Math.max(0, num(a.estHours)),
            importance: Math.max(1, Math.min(5, Math.round(num(a.importance, 3)))),
            weight: a.weight === null || a.weight === undefined ? null : Math.max(0, Math.min(100, num(a.weight))),
            status: a.status ?? "active",
            notes: a.notes ?? "",
            members: Array.isArray(a.members) ? a.members : [],
            submittedAt: a.submittedAt ?? null,
            tasks: Array.isArray(a.tasks)
              ? a.tasks.map((t) => ({
                  ...t,
                  name: t.name ?? "",
                  estHours: Math.max(0, num(t.estHours)),
                  targetDate: t.targetDate ?? "",
                  done: !!t.done,
                  doneAt: t.doneAt ?? null,
                  priority: ([1, 2, 3].includes(t.priority) ? t.priority : 2) as TaskPriority,
                  dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn : [],
                  ownerId: t.ownerId ?? null,
                }))
              : [],
          }))
      : [],
  };
}

export const TYPE_LABELS: Record<AssignmentType, string> = {
  essay: "Essay",
  report: "Report",
  coursework: "Coursework",
  presentation: "Presentation",
  research: "Research project",
  dissertation: "Dissertation",
  group: "Group assignment",
  other: "Other",
};
