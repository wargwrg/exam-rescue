// Clutch Up! tool switcher, shared by every product's navigation.
import { useStore } from "../lib/store";
import { Icon } from "./ui";

export type ToolKey = "exam-rescue" | "coursework" | "hub";

export const TOOLS = [
  { key: "exam-rescue" as const, name: "Exam Rescue", href: "#/today", blurb: "Revision plan to your last exam" },
  { key: "coursework" as const, name: "Coursework Command", href: "#/cc", blurb: "Assignments, deadlines and a work plan" },
];

/** Sidebar block listing all Clutch Up! tools (laptop layout). */
export function ToolSwitcher({ current }: { current: ToolKey }) {
  const { access, cwAccess } = useStore();
  const dot = (k: ToolKey) => {
    const a = k === "exam-rescue" ? access : cwAccess;
    if (!a || a.kind === "none") return null;
    const color = a.kind === "paid" ? "#4ADE80" : a.kind === "trial" ? "#FCD34D" : "#F87171";
    return <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ background: color }} />;
  };
  return (
    <nav aria-label="Clutch Up tools" className="flex flex-col gap-1">
      <span className="text-[11px] font-extrabold text-[#94A3B8] tracking-wider px-3 mb-0.5">CLUTCH UP! TOOLS</span>
      {TOOLS.map((t) => (
        <a
          key={t.key}
          href={t.href}
          aria-current={current === t.key ? "true" : undefined}
          className={`flex items-center justify-between h-10 px-3 rounded-[10px] text-sm no-underline ${current === t.key ? "bg-[#1E2B4A] text-white font-bold" : "text-[#CBD5E1] font-semibold hover:bg-[#1E2B4A]"}`}
        >
          {t.name} {dot(t.key)}
        </a>
      ))}
      <span className="flex items-center justify-between h-10 px-3 text-[#94A3B8] text-sm font-semibold">
        Student Balance <span className="text-[11px] border border-[#475569] rounded-full px-2 py-0.5">Soon</span>
      </span>
      <a href="#/hub" className={`flex items-center gap-2 h-10 px-3 rounded-[10px] text-sm no-underline ${current === "hub" ? "bg-[#1E2B4A] text-white font-bold" : "text-[#CBD5E1] font-semibold hover:bg-[#1E2B4A]"}`}>
        {Icon.apps(16)} Account & billing
      </a>
    </nav>
  );
}

/** Small "all tools" button for phone headers. */
export function AppsLink({ dark = false }: { dark?: boolean }) {
  return (
    <a href="#/hub" aria-label="All Clutch Up! tools and account" className={`lg:hidden w-11 h-11 flex items-center justify-center ${dark ? "text-white" : "text-[#334155]"}`}>
      {Icon.apps()}
    </a>
  );
}
