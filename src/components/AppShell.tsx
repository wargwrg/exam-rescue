// The frame every tool shares: navy sidebar on laptops, a frosted top bar and tab bar on phones,
// the tool's own colour, and a calm slide-in for each screen.
import type { ReactNode } from "react";
import { Icon, Logo } from "./ui";
import { ToolSwitcher, type ToolKey } from "./Tools";
import { go, useRoute } from "../lib/router";

export type NavItem = { key: string; path: string; label: string; icon: (s?: number) => ReactNode };
type Trial = { text: string; href: string; cta: string } | null;

const TOOL_CLASS: Record<ToolKey, string> = { "exam-rescue": "tool-er", coursework: "tool-cw", balance: "tool-sb", hub: "tool-hub" };

export function AppShell({
  tool,
  name,
  sidebar,
  tabs,
  active,
  tabActive = active,
  trial,
  children,
}: {
  tool: ToolKey;
  name: string;
  sidebar: readonly NavItem[];
  tabs: readonly NavItem[];
  active: string;
  tabActive?: string;
  trial: Trial;
  children: ReactNode;
}) {
  const route = useRoute();
  const routeKey = route.join("/");
  return (
    <div className={`${TOOL_CLASS[tool]} app-bg relative min-h-screen lg:flex`}>
      <div aria-hidden="true" className="app-glow" />
      {/* laptop sidebar */}
      <aside className="sidebar relative z-[1] hidden lg:flex w-[248px] shrink-0 px-4 py-6 flex-col gap-6 sticky top-0 h-screen overflow-y-auto border-r border-white/5">
        <Logo size={18} product={name} />
        <nav aria-label={name} className="flex flex-col gap-0.5">
          {sidebar.map((t) => {
            const on = active === t.key;
            return (
              <a
                key={t.key}
                href={`#/${t.path}`}
                aria-current={on ? "page" : undefined}
                className={`relative flex items-center gap-2.5 h-10 px-3 rounded-[10px] text-sm no-underline transition-colors ${
                  on ? "bg-white/[0.09] text-white font-bold" : "text-[#B6C2D6] font-semibold hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                {on && <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full" style={{ background: "var(--accent)" }} />}
                <span style={on ? { color: "var(--accent)" } : undefined}>{t.icon(19)}</span>
                {t.label}
              </a>
            );
          })}
        </nav>
        <div className="mt-auto">
          <ToolSwitcher current={tool} />
        </div>
      </aside>

      <div className="relative z-[1] flex-1 min-w-0 flex flex-col min-h-screen">
        {/* frosted top bar */}
        <header className="glass glass-top sticky top-0 z-30" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="mx-auto flex h-[52px] w-full max-w-[1100px] items-center gap-3 px-5 lg:px-8">
            <span className="flex min-w-0 items-center gap-2 lg:hidden">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: "var(--accent)" }} />
              <span className="truncate text-[15px] font-extrabold tracking-tight">{name === "Coursework Command" ? "Coursework" : name}</span>
            </span>
            <span className="ml-auto flex items-center gap-1.5">
              {trial && (
                <a
                  href={trial.href}
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--bd-FDE68A)] bg-[var(--bg-FFFBEB)] px-3 text-[12px] font-semibold text-[var(--tx-78350F)] no-underline"
                >
                  <span className="hidden sm:inline">{trial.text} ·</span>
                  <span className="sm:hidden whitespace-nowrap">{trial.text.replace("Free trial · ", "").replace(" days left", "d left")} ·</span>
                  <b className="whitespace-nowrap">{trial.cta}</b>
                </a>
              )}
              <a
                href="#/hub"
                aria-label="All Clutch Up! tools and account"
                className="lg:hidden flex h-10 w-10 items-center justify-center rounded-full text-[var(--tx-334155)] hover:bg-[var(--hv-F1F5F9)]"
              >
                {Icon.apps(20)}
              </a>
            </span>
          </div>
        </header>

        <main key={routeKey} className="screen-enter flex-1 w-full max-w-[1100px] mx-auto px-5 lg:px-8 pb-28 lg:pb-12">
          {children}
        </main>

        {/* phone tab bar */}
        <nav
          aria-label={name}
          className="glass glass-bottom lg:hidden fixed bottom-0 inset-x-0 h-[76px] flex justify-around items-start pt-2 z-40"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {tabs.map((t) => {
            const on = tabActive === t.key;
            return (
              <button
                key={t.key}
                onClick={() => go(t.path)}
                aria-current={on ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 min-w-14 min-h-11 pt-1.5 text-[11px] transition-colors ${on ? "font-bold" : "font-medium text-[var(--tx-64748B)]"}`}
                style={on ? { color: "var(--accent-text)" } : undefined}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 h-[3px] rounded-full transition-all duration-300 ${on ? "w-6 opacity-100" : "w-0 opacity-0"}`}
                  style={{ background: "var(--accent)" }}
                />
                {t.icon()}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
