// Changes to Coursework Command data. Each function edits a draft copy (see store.updateCw).
import { uid } from "../lib/demo";
import { isValidISO } from "../lib/dates";
import type { ISODate } from "../lib/types";
import { buildTasks, DEFAULT_HOURS, hoursForWords } from "../lib/cw/templates";
import type { Assignment, AssignmentType, CwData, CwLog, CwTask } from "../lib/cw/types";

export interface AssignmentDraft {
  title: string;
  subject: string;
  type: AssignmentType;
  dueDate: string;
  dueTime: string;
  estHours: string;
  importance: number;
  startDate: string;
  weight: string;
  description: string;
  notes: string;
  words: string;
  useTemplate: boolean;
}

export function blankDraft(): AssignmentDraft {
  return { title: "", subject: "", type: "essay", dueDate: "", dueTime: "23:59", estHours: String(DEFAULT_HOURS.essay), importance: 3, startDate: "", weight: "", description: "", notes: "", words: "", useTemplate: true };
}

export function draftFrom(a: Assignment): AssignmentDraft {
  return {
    title: a.title,
    subject: a.subject,
    type: a.type,
    dueDate: a.dueDate,
    dueTime: a.dueTime,
    estHours: String(a.estHours),
    importance: a.importance,
    startDate: a.startDate,
    weight: a.weight === null ? "" : String(a.weight),
    description: a.description,
    notes: a.notes,
    words: "",
    useTemplate: false,
  };
}

/** Returns an error message, or null when the draft is fine. */
export function validateDraft(d: AssignmentDraft, today: ISODate, isNew: boolean): string | null {
  if (!d.title.trim()) return "Give the assignment a title.";
  if (d.title.trim().length > 120) return "Keep the title under 120 characters.";
  if (!isValidISO(d.dueDate)) return "Pick a valid due date.";
  if (isNew && d.dueDate < today) return "The due date is in the past. Pick today or a later date.";
  if (!/^\d{2}:\d{2}$/.test(d.dueTime)) return "Pick a valid due time.";
  const est = Number(d.estHours);
  if (!Number.isFinite(est) || est <= 0) return "Estimated hours must be more than 0.";
  if (est > 1000) return "Estimated hours must be 1000 or less.";
  if (d.startDate && !isValidISO(d.startDate)) return "Pick a valid start date, or leave it empty.";
  if (d.startDate && d.startDate > d.dueDate) return "The start date must be before the due date.";
  if (d.weight.trim() !== "") {
    const w = Number(d.weight);
    if (!Number.isFinite(w) || w < 0 || w > 100) return "Grade weighting must be between 0 and 100%.";
  }
  return null;
}

export function estimateFromWords(words: string): number | null {
  const w = Number(words);
  return Number.isFinite(w) && w > 0 ? hoursForWords(w) : null;
}

export function createAssignment(d: AssignmentDraft): Assignment {
  const est = Math.round(Number(d.estHours) * 4) / 4;
  const id = uid();
  return {
    id,
    title: d.title.trim(),
    subject: d.subject.trim(),
    type: d.type,
    description: d.description.trim(),
    startDate: d.startDate,
    dueDate: d.dueDate,
    dueTime: d.dueTime,
    estHours: est,
    importance: d.importance,
    weight: d.weight.trim() === "" ? null : Number(d.weight),
    status: "active",
    notes: d.notes,
    tasks: d.useTemplate ? buildTasks(d.type, est, uid) : [newTask("Work on this assignment", est)],
    members: [],
    createdAt: new Date().toISOString(),
    submittedAt: null,
  };
}

export function applyDraft(a: Assignment, d: AssignmentDraft) {
  a.title = d.title.trim();
  a.subject = d.subject.trim();
  a.type = d.type;
  a.dueDate = d.dueDate;
  a.dueTime = d.dueTime;
  a.estHours = Math.round(Number(d.estHours) * 4) / 4;
  a.importance = d.importance;
  a.startDate = d.startDate;
  a.weight = d.weight.trim() === "" ? null : Number(d.weight);
  a.description = d.description.trim();
  a.notes = d.notes;
}

export function newTask(name: string, est: number): CwTask {
  return { id: uid(), name, estHours: est, targetDate: "", done: false, doneAt: null, priority: 2, dependsOn: [], ownerId: null };
}

export function findA(d: CwData, id: string) {
  return d.assignments.find((a) => a.id === id);
}

export function setTaskDone(d: CwData, aId: string, tId: string, done: boolean, today: ISODate) {
  const t = findA(d, aId)?.tasks.find((x) => x.id === tId);
  if (!t) return;
  t.done = done;
  t.doneAt = done ? today : null;
}

export function moveTask(d: CwData, aId: string, tId: string, dir: -1 | 1) {
  const a = findA(d, aId);
  if (!a) return;
  const i = a.tasks.findIndex((t) => t.id === tId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= a.tasks.length) return;
  [a.tasks[i], a.tasks[j]] = [a.tasks[j], a.tasks[i]];
}

export function deleteTask(d: CwData, aId: string, tId: string) {
  const a = findA(d, aId);
  if (!a) return;
  a.tasks = a.tasks.filter((t) => t.id !== tId);
  for (const t of a.tasks) t.dependsOn = t.dependsOn.filter((x) => x !== tId);
  for (const l of d.logs) if (l.taskId === tId) l.taskId = null;
}

export function deleteAssignment(d: CwData, aId: string) {
  d.assignments = d.assignments.filter((a) => a.id !== aId);
  d.logs = d.logs.filter((l) => l.assignmentId !== aId);
}

export function deleteMember(d: CwData, aId: string, mId: string) {
  const a = findA(d, aId);
  if (!a) return;
  a.members = a.members.filter((m) => m.id !== mId);
  for (const t of a.tasks) if (t.ownerId === mId) t.ownerId = null;
}

/** Adds a time log. Returns false (and changes nothing) if this planned session was already logged. */
export function addLog(d: CwData, log: Omit<CwLog, "id">): boolean {
  if (log.sessionKey && d.logs.some((l) => l.sessionKey === log.sessionKey)) return false;
  if (!(log.hours > 0) || log.hours > 24 || !isValidISO(log.date)) return false;
  if (!findA(d, log.assignmentId)) return false;
  d.logs.push({ ...log, id: uid() });
  return true;
}

export function toCsv(d: CwData): string {
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [["Assignment", "Subject", "Type", "Due", "Status", "Task", "Task hours", "Task done", "Target date"]];
  for (const a of d.assignments) for (const t of a.tasks.length ? a.tasks : [null]) rows.push([a.title, a.subject, a.type, `${a.dueDate} ${a.dueTime}`, a.status, t?.name ?? "", String(t?.estHours ?? ""), t ? (t.done ? "yes" : "no") : "", t?.targetDate ?? ""]);
  rows.push([]);
  rows.push(["Log date", "Assignment", "Task", "Hours", "Notes"]);
  for (const l of d.logs) {
    const a = findA(d, l.assignmentId);
    rows.push([l.date, a?.title ?? "", a?.tasks.find((t) => t.id === l.taskId)?.name ?? "", String(l.hours), l.notes]);
  }
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}
