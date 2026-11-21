// Lightweight academic overview for Student Balance. Shows Exam Rescue / Coursework Command data only
// when the student has access to those tools; otherwise their own manual study items.
import { useMemo } from "react";
import { useStore } from "../lib/store";
import { addDays, weekStart } from "../lib/dates";
import type { ISODate } from "../lib/types";

export interface AcademicItem {
  date: ISODate;
  text: string;
  kind: "exam" | "deadline" | "study";
  href: string;
}

export function useAcademic() {
  const { data, access, plan, cw, cwAccess, cwPlan, sb, today } = useStore();
  return useMemo(() => {
    const items: AcademicItem[] = [];
    const erOn = data.setupDone && (access?.kind === "trial" || access?.kind === "paid");
    const cwOn = cw.setupDone && (cwAccess.kind === "trial" || cwAccess.kind === "paid");
    if (erOn) for (const s of data.subjects) if (s.examDate >= today) items.push({ date: s.examDate, text: `Exam: ${s.name}`, kind: "exam", href: "#/today" });
    if (cwOn) for (const m of cwPlan.assignments) if (m.active && m.assignment.dueDate >= today) items.push({ date: m.assignment.dueDate, text: `Due: ${m.assignment.title}`, kind: "deadline", href: `#/cc/a/${m.assignment.id}` });
    for (const m of sb.manualStudy) if (m.date >= today) items.push({ date: m.date, text: `${m.kind === "exam" ? "Exam" : m.kind === "deadline" ? "Due" : "Study"}: ${m.title}`, kind: m.kind, href: "#/sb/balance" });
    items.sort((a, b) => a.date.localeCompare(b.date));
    const ws = weekStart(today);
    const inWeek = (d: string) => d >= ws && d <= addDays(ws, 6);
    const plannedRevision = erOn ? plan.sessions.filter((s) => inWeek(s.date)).length * plan.sessionLen : 0;
    const doneRevision = erOn ? data.logs.filter((l) => inWeek(l.date)).reduce((a, l) => a + l.hours, 0) : 0;
    const plannedCw = cwOn ? cwPlan.sessions.filter((s) => inWeek(s.date)).reduce((a, s) => a + s.hours, 0) : 0;
    const doneCw = cwOn ? cw.logs.filter((l) => inWeek(l.date)).reduce((a, l) => a + l.hours, 0) : 0;
    const note = !erOn && !cwOn ? "Using Exam Rescue or Coursework Command? Their exams, deadlines and study plans show here automatically." : null;
    return { items, erOn, cwOn, plannedRevision, doneRevision, plannedCw, doneCw, note };
  }, [data, access, plan, cw, cwAccess, cwPlan, sb.manualStudy, today]);
}
