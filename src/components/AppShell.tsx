// The frame every tool shares: navy sidebar on laptops, a frosted top bar and tab bar on phones,
// the tool's own colour, and a calm slide-in for each screen.
import { useEffect, useRef, type ReactNode } from "react";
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
  // which way to slide the new screen: towards the tab you picked
  const tabIdx = Math.max(0, tabs.findIndex((t) => t.key === tabActive));
  const lastIdx = useRef(tabIdx);
  const dir = tabIdx > lastIdx.current ? "left" : tabIdx < lastIdx.current ? "right" : "up";
  useEffect(() => {
    lastIdx.current = tabIdx;
  }, [tabIdx]);
  return (
    <div className={`${TOOL_CLASS[tool]} app-bg relative min-h-screen lg:flex`}>
      <div aria-hidden="true" className="app-glow" />
      <div aria-hidden="true" className="app-grain" />
      {/* laptop sidebar */}
      <aside className="sidebar relative z-[1] hidden lg:flex w-[248px] shrink-0 px-3 py-6 flex-col gap-6 sticky top-0 h-screen overflow-y-auto">
        <div className="px-2">
          <span className="logo-light">
            <Logo dark={false} size={17} product={name} />
          </span>
          <span className="logo-dark">
            <Logo size={17} product={name} />
          </span>
        </div>
        <nav aria-label={name} className="flex flex-col gap-0.5">
          {sidebar.map((t) => {
            const on = active === t.key;
            return (
              <a
                key={t.key}
                href={`#/${t.path}`}
                aria-current={on ? "page" : undefined}
                className={`relative flex items-center gap-2.5 h-9 px-2.5 rounded-[9px] text-[14px] no-underline transition-colors ${
                  on ? "font-semibold" : "font-medium text-[var(--tx-1E293B)] hover:bg-[var(--tab-pill)]"
                }`}
                style={on ? { background: "var(--accent-soft)", color: "var(--accent-text)" } : undefined}
              >
                <span style={{ color: "var(--accent)" }}>{t.icon(18)}</span>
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
                  className="glass-circle flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-white no-underline"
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

        <main key={routeKey} data-dir={dir} className="screen-enter flex-1 w-full max-w-[1100px] mx-auto px-5 lg:px-8 pb-32 lg:pb-12">
          {children}
        </main>

        {/* phone tab bar: a floating glass capsule */}
        <nav
          aria-label={name}
          className="glass-float lg:hidden fixed inset-x-4 z-40 flex h-[64px] items-center justify-around rounded-[32px] px-[6px]"
          style={{ bottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
        >
          <span
            aria-hidden="true"
            className="tab-thumb absolute top-[5px] bottom-[5px] left-[6px] rounded-[26px]"
            style={{ width: `calc((100% - 12px) / ${tabs.length})`, transform: `translateX(${tabIdx * 100}%)` }}
          />
          {tabs.map((t) => {
            const on = tabActive === t.key;
            return (
              <button
                key={t.key}
                onClick={() => go(t.path)}
                aria-current={on ? "page" : undefined}
                className={`relative z-[1] flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[24px] text-[10.5px] tracking-[0.01em] transition-colors duration-300 ${on ? "font-semibold text-white" : "font-medium text-white/70"}`}
              >
                {t.icon(21)}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
