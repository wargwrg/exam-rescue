import type { ReactNode } from "react";
import type { AssignmentMetrics, CwLabel, ProgressStatus } from "../lib/cw/engine";
import { subjectColor } from "../lib/cw/engine";
import { useStore } from "../lib/store";
import { dayShort, fmtShort } from "../lib/dates";

const LABEL: Record<CwLabel, string> = {
  Critical: "bg-[#DC2626] text-white",
  High: "bg-[var(--bg-FED7AA)] text-[var(--tx-7C2D12)]",
  Medium: "bg-[var(--bg-FDE68A)] text-[var(--tx-78350F)]",
  Low: "bg-[var(--bg-DBEAFE)] text-[var(--tx-1E3A8A)]",
  Completed: "bg-[var(--bg-DCFCE7)] text-[var(--tx-14532D)]",
};
export function LabelBadge({ label }: { label: CwLabel }) {
  return <span className={`text-[11px] font-bold px-2 py-[3px] rounded-full whitespace-nowrap ${LABEL[label]}`}>{label}</span>;
}

const STATUS: Record<ProgressStatus, string> = {
  "Not started": "text-[var(--tx-475569)]",
  "In progress": "text-[var(--tx-1D4ED8)]",
  "Ready to submit": "text-[var(--tx-15803D)]",
  Submitted: "text-[var(--tx-15803D)]",
  Archived: "text-[var(--tx-64748B)]",
  Overdue: "text-[var(--tx-B91C1C)]",
};
export function StatusText({ status }: { status: ProgressStatus }) {
  return <span className={`text-xs font-bold ${STATUS[status]}`}>{status}</span>;
}

export function useSubjectColor() {
  const { data } = useStore();
  return (name: string) => subjectColor(name || "General", data.subjects);
}

/** "Due Fri 21 Nov, 23:59" */
export function dueText(m: AssignmentMetrics) {
  const a = m.assignment;
  return `Due ${dayShort(a.dueDate)} ${fmtShort(a.dueDate)}, ${a.dueTime}`;
}

/** "in 3 days" / "in 5h" / "2 days late" */
export function countdown(m: AssignmentMetrics): string {
  const h = m.hoursLeft;
  if (h === null) return "";
  if (m.assignment.status !== "active") return m.assignment.status === "submitted" ? "Submitted" : "Archived";
  if (h < 0) {
    const late = -h;
    return late < 24 ? `${Math.max(1, Math.round(late))}h late` : `${Math.round(late / 24)} day${Math.round(late / 24) === 1 ? "" : "s"} late`;
  }
  if (h < 1) return "in under an hour";
  if (h < 48) return `in ${Math.round(h)}h`;
  return `in ${Math.round(h / 24)} days`;
}

export function countdownTone(m: AssignmentMetrics) {
  if (m.assignment.status !== "active") return "text-[var(--tx-15803D)]";
  if (m.urgency === "overdue" || m.urgency === "24h") return "text-[var(--tx-B91C1C)]";
  if (m.urgency === "3d") return "text-[var(--tx-B45309)]";
  return "text-[var(--tx-1E3A8A)]";
}

export function Warning({ level, children, href }: { level: "red" | "amber" | "blue"; children: ReactNode; href?: string }) {
  const cls = level === "red" ? "border-[var(--bd-FECACA)] text-[var(--tx-7F1D1D)]" : level === "amber" ? "border-[var(--bd-FDE68A)] text-[var(--tx-78350F)]" : "border-[var(--bd-BFDBFE)] text-[var(--tx-1E3A8A)]";
  const dot = level === "red" ? "bg-[#DC2626]" : level === "amber" ? "bg-[#D97706]" : "bg-[var(--bg-2563EB)]";
  const inner = (
    <>
      <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${dot}`} />
      <span>{children}</span>
    </>
  );
  return href ? (
    <a href={href} className={`bg-[var(--bg-FFFFFF)] border rounded-xl px-3 py-2.5 text-[13px] no-underline flex gap-2 items-start ${cls}`}>
      {inner}
    </a>
  ) : (
    <div className={`bg-[var(--bg-FFFFFF)] border rounded-xl px-3 py-2.5 text-[13px] flex gap-2 items-start ${cls}`}>{inner}</div>
  );
}

export const selectCls = "h-11 w-full border border-[var(--bd-CBD5E1)] rounded-[10px] px-3 text-[15px] bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] focus:outline-2 focus:outline-[var(--bd-2563EB)]";
export const textareaCls = "w-full border border-[var(--bd-CBD5E1)] rounded-[10px] px-3 py-2 text-[15px] bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] focus:outline-2 focus:outline-[var(--bd-2563EB)]";

/** 0.25 → "15 min", 1.5 → "1h 30m", 2 → "2h" */
export function fmtDur(h: number): string {
  const mins = Math.round((Number(h) || 0) * 60);
  if (mins <= 0) return "0h";
  if (mins < 60) return `${mins} min`;
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  return mm ? `${hh}h ${mm}m` : `${hh}h`;
}
