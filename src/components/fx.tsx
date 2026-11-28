// Visual building blocks shared by every tool: progress rings, counting numbers, subject tags,
// empty states, loading placeholders and the light/dark switch. All motion is short and plays once.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useThemePref, type ThemePref } from "../lib/theme";

const reduceMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------- numbers that count up once

/** Counts from 0 to `value` the first time it appears, then follows changes smoothly. */
export function useCountUp(value: number, ms = 700): number {
  const [shown, setShown] = useState(() => (reduceMotion() ? value : 0));
  const from = useRef(shown);
  useEffect(() => {
    if (reduceMotion() || !Number.isFinite(value)) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const v = a + (value - a) * e;
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** A number that counts up, e.g. <Num value={42.5} format={fmtMoney} />. */
export function Num({ value, format = (n) => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) {
  const v = useCountUp(value);
  // screen readers get the final value straight away
  return (
    <>
      <span aria-hidden="true">{format(v)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

// ---------------------------------------------------------------- progress ring

export function ProgressRing({
  pct,
  size = 64,
  stroke = 7,
  color = "var(--accent, #2563EB)",
  track = "var(--ring-track)",
  label,
  children,
}: {
  pct: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  label?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          className="ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - p / 100)}
          style={{ ["--ring-len" as string]: `${len}` }}
        />
      </svg>
      {children !== undefined && <div className="absolute inset-0 flex items-center justify-center text-center leading-none">{children}</div>}
    </div>
  );
}

/** Ring with a counting percentage in the middle. */
export function PercentRing({ pct, size = 64, stroke, color, track, label, textClass = "text-[15px]" }: { pct: number; size?: number; stroke?: number; color?: string; track?: string; label?: string; textClass?: string }) {
  return (
    <ProgressRing pct={pct} size={size} stroke={stroke ?? Math.max(4, Math.round(size / 10))} color={color} track={track} label={label ?? `${Math.round(pct)} percent`}>
      <span className={`num font-bold ${textClass}`}>
        <Num value={pct} format={(n) => `${Math.round(n)}%`} />
      </span>
    </ProgressRing>
  );
}

// ---------------------------------------------------------------- subjects: colour tag + icon

const P = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const ICONS: { test: RegExp; svg: (s: number) => ReactNode }[] = [
  { test: /math|calc|algebra|statistic|stats|further/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M18 5H7l6 7-6 7h11" /></svg> },
  { test: /chem/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M9 3h6M10 3v6l-5 9a2 2 0 001.8 3h10.4a2 2 0 001.8-3l-5-9V3" /><path d="M7.5 15h9" /></svg> },
  { test: /bio|anatomy|life/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19z" /><path d="M5 19l8-8" /></svg> },
  { test: /phys|mechanic|astro/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="1.5" /><ellipse cx="12" cy="12" rx="9" ry="3.6" /><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(-60 12 12)" /></svg> },
  { test: /hist|classic/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M3 21h18M4 10h16M12 3l9 5H3z" /><path d="M6 10v8M10 10v8M14 10v8M18 10v8" /></svg> },
  { test: /geo|environment/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></svg> },
  { test: /art|design|graphic|photo/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M12 3a9 9 0 100 18c1.1 0 1.5-.9 1.2-1.8-.4-1 .3-2.2 1.4-2.2H17a4 4 0 004-4c0-5.5-4-10-9-10z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></svg> },
  { test: /comput|ict|program|coding|software|it\b/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" /></svg> },
  { test: /music/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg> },
  { test: /econ|business|account|finance|market/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg> },
  { test: /psych|socio|philos|religio|ethic/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M12 4a5 5 0 00-5 5c0 1.5.5 2.5 1 3.3V15h8v-2.7c.5-.8 1-1.8 1-3.3a5 5 0 00-5-5z" /><path d="M9 19h6M10 22h4" /></svg> },
  { test: /pe\b|sport|physical/i, svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M12 3v18M3 12h18" /></svg> },
  {
    test: /english|malti|maltese|french|italian|spanish|german|language|lit|arabic|latin|greek|chinese/i,
    svg: (s) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M4 5h7l2 3h7v11H4z" /><path d="M8 12h8M8 15h5" /></svg>,
  },
];
const BOOK = (s: number) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...P}>
    <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z" />
    <path d="M4 19V5M8 7h7" />
  </svg>
);

export function SubjectIcon({ name, size = 16 }: { name: string; size?: number }) {
  const hit = ICONS.find((i) => i.test.test(name));
  return <span aria-hidden="true" className="inline-flex">{(hit?.svg ?? BOOK)(size)}</span>;
}

/** Tinted square with the subject's icon, in the subject's colour. */
export function SubjectBadge({ name, color, size = 34 }: { name: string; color: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-[10px]"
      style={{ width: size, height: size, color, background: `color-mix(in srgb, ${color} 14%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 22%, transparent)` }}
    >
      <SubjectIcon name={name} size={Math.round(size * 0.5)} />
    </span>
  );
}

/** Small pill: icon + subject name, tinted with the subject's colour. */
export function SubjectTag({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-[3px] text-[11px] font-bold"
      style={{ color: `color-mix(in srgb, ${color} 75%, var(--tx-0F172A))`, background: `color-mix(in srgb, ${color} 13%, transparent)` }}
    >
      <SubjectIcon name={name} size={12} />
      <span className="truncate">{name}</span>
    </span>
  );
}

// ---------------------------------------------------------------- empty states

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="ui-card flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] px-6 py-8 text-center">
      {icon && <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft,rgba(37,99,235,0.1))] text-[var(--accent-text,#1D4ED8)]">{icon}</span>}
      <p className="m-0 text-[15px] font-extrabold">{title}</p>
      {body && <p className="m-0 max-w-[340px] text-[13px] leading-relaxed text-[var(--tx-475569)]">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- loading placeholders

export function Skeleton({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} style={style} />;
}

/** Shown while an account loads: the outline of a screen, shimmering. */
export function AppSkeleton() {
  return (
    <div className="app-bg min-h-screen lg:flex" role="status" aria-label="Loading">
      <div className="sidebar hidden w-[248px] shrink-0 lg:block" />
      <div className="mx-auto w-full max-w-[1100px] px-5 pt-8 lg:px-8">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="mt-3 h-8 w-56" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[92px] rounded-2xl" />
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[76px] rounded-2xl" />
          ))}
        </div>
        <span className="sr-only">Loading your plan…</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- light / dark switch

const THEME_OPTS: { v: ThemePref; label: string }[] = [
  { v: "system", label: "Auto" },
  { v: "light", label: "Light" },
  { v: "dark", label: "Dark" },
];

export function ThemeSwitch() {
  const [pref, setPref] = useThemePref();
  return (
    <div role="radiogroup" aria-label="Appearance" className="inline-flex rounded-xl bg-[var(--bg-F1F5F9)] p-1">
      {THEME_OPTS.map((o) => {
        const on = pref === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setPref(o.v)}
            className={`h-9 min-w-[64px] rounded-[9px] px-3 text-[13px] font-semibold transition ${
              on ? "bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] shadow-[0_1px_3px_rgba(15,23,42,0.12)]" : "text-[var(--tx-475569)] hover:text-[var(--tx-0F172A)]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A settings row with the appearance switch. */
export function AppearanceRow() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <span className="text-[15px] font-bold">Appearance</span>
        <span className="text-xs text-[var(--tx-475569)]">Auto follows your phone or computer.</span>
      </div>
      <ThemeSwitch />
    </div>
  );
}

// ---------------------------------------------------------------- hero card

export type HeroStat = { label: string; value: ReactNode };

/** Summary card at the top of a main screen: a big rounded number and a ring in the tool's colour, like Apple's Fitness app. */
export function Hero({
  kicker,
  value,
  sub,
  ring,
  icon,
  stats,
  action,
  children,
}: {
  kicker: string;
  value: ReactNode;
  sub?: ReactNode;
  ring?: { pct: number; label: string; caption?: string };
  icon?: ReactNode;
  stats?: HeroStat[];
  action?: ReactNode;
  children?: ReactNode;
}) {
  const track = "color-mix(in srgb, var(--accent) 18%, transparent)";
  return (
    <section className="hero relative overflow-hidden rounded-[24px] px-5 py-5 lg:px-6 lg:py-6">
      <div className="relative flex items-center gap-5">
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[13px] font-semibold" style={{ color: "var(--accent-text)" }}>
            {kicker}
          </p>
          <div className="num mt-1 text-[34px] leading-[1.05] font-bold tracking-[-0.025em] text-[var(--tx-0F172A)] lg:text-[40px]">{value}</div>
          {sub && <div className="mt-1.5 text-[15px] leading-snug text-[var(--tx-475569)]">{sub}</div>}
          {stats && stats.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              {stats.slice(0, 2).map((s) => (
                <span key={s.label} className="inline-flex items-baseline gap-1.5 text-[var(--tx-475569)]">
                  {s.label}
                  <b className="num font-semibold text-[var(--tx-0F172A)]">{s.value}</b>
                </span>
              ))}
            </div>
          )}
          {action && <div className="mt-4">{action}</div>}
        </div>
        {ring ? (
          <div className="flex shrink-0 flex-col items-center gap-1">
            <span className="lg:hidden">
              <PercentRing pct={ring.pct} size={96} stroke={11} color="var(--accent)" track={track} textClass="num text-[19px] font-bold" label={ring.label} />
            </span>
            <span className="hidden lg:block">
              <PercentRing pct={ring.pct} size={116} stroke={13} color="var(--accent)" track={track} textClass="num text-[23px] font-bold" label={ring.label} />
            </span>
            {ring.caption && <span className="text-[11px] font-medium text-[var(--tx-64748B)]">{ring.caption}</span>}
          </div>
        ) : icon ? (
          <span aria-hidden="true" className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl sm:flex" style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
            {icon}
          </span>
        ) : null}
      </div>
      {children && <div className="relative mt-4">{children}</div>}
    </section>
  );
}
