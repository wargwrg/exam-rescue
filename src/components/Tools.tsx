// Clutch Up! tool switcher, shared by every product's navigation.
import { useStore } from "../lib/store";
import { Icon } from "./ui";

export type ToolKey = "exam-rescue" | "coursework" | "balance" | "hub";

export const TOOLS = [
  { key: "exam-rescue" as const, name: "Exam Rescue", href: "#/today", blurb: "Revision plan to your last exam" },
  { key: "coursework" as const, name: "Coursework Command", href: "#/cc", blurb: "Assignments, deadlines and a work plan" },
  { key: "balance" as const, name: "Student Balance", href: "#/sb", blurb: "Shifts, money and study time" },
];

/** Sidebar block listing all Clutch Up! tools (laptop layout). */
export function ToolSwitcher({ current }: { current: ToolKey }) {
  const { access, cwAccess, sbAccess } = useStore();
  const dot = (k: ToolKey) => {
    const a = k === "exam-rescue" ? access : k === "coursework" ? cwAccess : sbAccess;
    if (!a || a.kind === "none") return null;
    const color = a.kind === "paid" ? "#34C759" : a.kind === "trial" ? "#FF9F0A" : "#FF3B30";
    return <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ background: color }} />;
  };
  return (
    <nav aria-label="Clutch Up tools" className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold text-[var(--tx-64748B)] px-2.5 mb-0.5">Clutch Up! tools</span>
      {TOOLS.map((t) => (
        <a
          key={t.key}
          href={t.href}
          aria-current={current === t.key ? "true" : undefined}
          className={`flex items-center justify-between h-9 px-2.5 rounded-[9px] text-[14px] no-underline text-[var(--tx-1E293B)] ${current === t.key ? "bg-[var(--tab-pill)] font-semibold" : "font-medium hover:bg-[var(--tab-pill)]"}`}
        >
          {t.name} {dot(t.key)}
        </a>
      ))}
      <a href="#/hub" className={`flex items-center gap-2 h-9 px-2.5 rounded-[9px] text-[14px] no-underline text-[var(--tx-1E293B)] ${current === "hub" ? "bg-[var(--tab-pill)] font-semibold" : "font-medium hover:bg-[var(--tab-pill)]"}`}>
        {Icon.apps(16)} Account & billing
      </a>
    </nav>
  );
}

/** Small "all tools" button for phone headers. */
export function AppsLink(_props: { dark?: boolean }) {
  // the frosted top bar now carries the "all tools" button on phones
  return null;
}
