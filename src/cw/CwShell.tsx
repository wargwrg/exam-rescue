import type { ReactNode } from "react";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { Icon, Logo } from "../components/ui";
import { ToolSwitcher } from "../components/Tools";

const TABS = [
  { key: "dashboard", path: "cc", label: "Dashboard", icon: Icon.dashboard },
  { key: "assignments", path: "cc/assignments", label: "Assignments", icon: Icon.topics },
  { key: "calendar", path: "cc/calendar", label: "Calendar", icon: Icon.plan },
  { key: "settings", path: "cc/settings", label: "Settings", icon: Icon.gear },
] as const;

export function CwShell({ active, children }: { active: string; children: ReactNode }) {
  const { cwAccess } = useStore();
  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:flex">
      <aside className="hidden lg:flex w-[248px] shrink-0 bg-[#14213D] px-4 py-6 flex-col gap-6 sticky top-0 h-screen overflow-y-auto">
        <Logo size={18} product="Coursework Command" />
        <nav aria-label="Coursework Command" className="flex flex-col gap-1">
          {TABS.map((t) => (
            <a
              key={t.key}
              href={`#/${t.path}`}
              aria-current={active === t.key ? "page" : undefined}
              className={`flex items-center gap-2.5 h-11 px-3 rounded-[10px] text-sm no-underline ${active === t.key ? "bg-[#1D4ED8] text-white font-bold" : "text-[#CBD5E1] font-semibold hover:bg-[#1E2B4A]"}`}
            >
              {t.icon(20)}
              {t.label}
            </a>
          ))}
        </nav>
        <div className="mt-auto">
          <ToolSwitcher current="coursework" />
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {cwAccess.kind === "trial" && (
          <a href="#/cc/unlock" className="bg-[#14213D] lg:bg-[#FEF3C7] text-white lg:text-[#78350F] no-underline flex justify-between items-center px-5 lg:px-8 min-h-11 text-[13px] gap-2">
            <span>
              <b>Free trial</b> · {cwAccess.daysLeft > 1 ? `${cwAccess.daysLeft} days left` : `${cwAccess.hoursLeft}h left`}
            </span>
            <span className="text-[#FCD34D] lg:text-[#78350F] font-extrabold">Unlock Coursework Command</span>
          </a>
        )}
        <main className="flex-1 w-full max-w-[1100px] mx-auto px-5 lg:px-8 pb-28 lg:pb-12">{children}</main>
        <nav
          aria-label="Coursework Command"
          className="lg:hidden fixed bottom-0 inset-x-0 h-[76px] bg-white border-t border-[#E2E8F0] flex justify-around items-start pt-2.5 z-40"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => go(t.path)}
              className={`flex flex-col items-center gap-1 min-w-16 min-h-11 text-[11px] ${active === t.key ? "text-[#1D4ED8] font-bold" : "text-[#64748B] font-medium"}`}
              aria-current={active === t.key ? "page" : undefined}
            >
              {t.icon()}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
