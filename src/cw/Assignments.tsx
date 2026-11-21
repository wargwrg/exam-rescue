import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { Bar, Card, Dot, Icon, PageHeader, inputCls } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { TYPE_LABELS } from "../lib/cw/types";
import type { CwLabel } from "../lib/cw/engine";
import { AssignmentSheet } from "./AssignmentForm";
import { LabelBadge, StatusText, countdown, countdownTone, dueText, selectCls, useSubjectColor } from "./ui";

type StatusFilter = "active" | "submitted" | "archived" | "all";
const RANK: Record<CwLabel, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, Completed: 4 };

export function CwAssignments() {
  const { cwPlan } = useStore();
  const color = useSubjectColor();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const [priority, setPriority] = useState<CwLabel | "">("");
  const [sort, setSort] = useState<"deadline" | "priority">("deadline");
  const [adding, setAdding] = useState(false);

  const subjects = Array.from(new Set(cwPlan.assignments.map((m) => m.assignment.subject).filter(Boolean))).sort();
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return cwPlan.assignments
      .filter((m) => status === "all" || m.assignment.status === status)
      .filter((m) => !subject || m.assignment.subject === subject)
      .filter((m) => !priority || m.label === priority)
      .filter((m) => !needle || [m.assignment.title, m.assignment.subject, m.assignment.description, m.assignment.notes, TYPE_LABELS[m.assignment.type]].join(" ").toLowerCase().includes(needle))
      .sort((a, b) =>
        sort === "priority"
          ? RANK[a.label] - RANK[b.label] || b.score - a.score
          : a.assignment.dueDate.localeCompare(b.assignment.dueDate) || a.assignment.dueTime.localeCompare(b.assignment.dueTime),
      );
  }, [cwPlan, q, subject, status, priority, sort]);

  return (
    <>
      <PageHeader
        eyebrow={`${cwPlan.totals.active} active · ${cwPlan.totals.completed} submitted`}
        title="Assignments"
        right={
          <div className="flex items-center gap-1">
            <button onClick={() => setAdding(true)} aria-label="Add assignment" className="h-11 px-3.5 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm flex items-center gap-1.5">
              {Icon.plus(18)} <span className="hidden sm:inline">Add</span>
            </button>
            <AppsLink />
          </div>
        }
      />
      <div className="flex flex-col gap-3">
        <div className="relative">
          <span className="absolute left-3 top-3 text-[#64748B]">{Icon.search()}</span>
          <input aria-label="Search assignments" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, subject, notes…" className={inputCls + " pl-9"} />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <select aria-label="Filter by status" className={selectCls} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
            <option value="active">Active</option>
            <option value="submitted">Submitted</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
          <select aria-label="Filter by subject" className={selectCls} value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Filter by priority" className={selectCls} value={priority} onChange={(e) => setPriority(e.target.value as CwLabel | "")}>
            <option value="">Any priority</option>
            {(["Critical", "High", "Medium", "Low", "Completed"] as CwLabel[]).map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <select aria-label="Sort" className={selectCls} value={sort} onChange={(e) => setSort(e.target.value as "deadline" | "priority")}>
            <option value="deadline">Sort: deadline</option>
            <option value="priority">Sort: priority</option>
          </select>
        </div>

        {list.length === 0 ? (
          <Card className="p-5 text-sm text-[#475569] flex flex-col gap-3 items-start">
            {cwPlan.assignments.length === 0 ? "No assignments yet." : "Nothing matches these filters."}
            <button onClick={() => setAdding(true)} className="h-10 px-4 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm">
              Add assignment
            </button>
          </Card>
        ) : (
          <ul className="list-none m-0 p-0 grid gap-2.5 lg:grid-cols-2">
            {list.map((m) => (
              <li key={m.assignment.id}>
                <a href={`#/cc/a/${m.assignment.id}`} className="block bg-white border border-[#E2E8F0] rounded-2xl p-4 no-underline text-[#0F172A] hover:border-[#93C5FD]">
                  <div className="flex justify-between gap-2 items-start">
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                        <Dot color={color(m.assignment.subject)} />
                        {m.assignment.subject || "General"} · {TYPE_LABELS[m.assignment.type]}
                      </span>
                      <span className="text-base font-extrabold truncate">{m.assignment.title || "Untitled"}</span>
                    </div>
                    <LabelBadge label={m.label} />
                  </div>
                  <div className="mt-2 flex justify-between items-center text-xs gap-2">
                    <span className="text-[#475569]">{m.hoursLeft !== null ? dueText(m) : "No due date"}</span>
                    <span className={`font-bold ${countdownTone(m)}`}>{countdown(m)}</span>
                  </div>
                  <div className="mt-2.5">
                    <Bar pct={m.pctHours} color={m.assignment.status === "submitted" ? "#16A34A" : "#1D4ED8"} />
                  </div>
                  <div className="mt-2 flex justify-between items-center text-xs gap-2">
                    <span className="truncate text-[#334155]">
                      {m.assignment.status === "active" && m.nextTask ? (
                        <>
                          Next: <b>{m.nextTask.name}</b>
                        </>
                      ) : (
                        <StatusText status={m.status} />
                      )}
                    </span>
                    <span className="text-[#475569] shrink-0">
                      {m.tasksDone}/{m.tasksTotal} tasks{m.remaining ? ` · ${Math.round(m.remaining * 10) / 10}h left` : ""}
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <AssignmentSheet open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
