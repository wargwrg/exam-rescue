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
      className="glass-circle relative inline-flex shrink-0 items-center justify-center rounded-full text-white"
      style={{ width: size, height: size }}
    >
      <SubjectIcon name={name} size={Math.round(size * 0.46)} />
      <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white/40" style={{ background: color }} />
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
    <div className="ui-card flex flex-col items-center gap-2 rounded-2xl border border-[var(--bd-E2E8F0)] bg-[var(--bg-FFFFFF)] px-6 py-8 text-center">
      {icon && <span className="glass-circle mb-1 flex h-12 w-12 items-center justify-center rounded-full text-white">{icon}</span>}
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
  const idx = Math.max(0, THEME_OPTS.findIndex((o) => o.v === pref));
  return (
    <div role="radiogroup" aria-label="Appearance" className="seg-track relative inline-grid grid-cols-3 rounded-[14px] p-1">
      <span aria-hidden="true" className="seg-thumb absolute top-1 bottom-1 left-1 rounded-[11px]" style={{ width: "calc((100% - 8px) / 3)", transform: `translateX(${idx * 100}%)` }} />
      {THEME_OPTS.map((o) => {
        const on = pref === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={(e) => setPref(o.v, { x: e.clientX, y: e.clientY })}
            className={`relative z-[1] h-9 min-w-[70px] rounded-[11px] px-3 text-[13px] transition-colors duration-300 ${on ? "font-semibold text-white" : "font-medium text-white/70 hover:text-white"}`}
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

// ---------------------------------------------------------------- sparkline

/** Totals per day for the last `n` days (oldest first), e.g. hours studied. */
export function perDay<T extends { date: string }>(items: T[], today: string, n: number, value: (x: T) => number): number[] {
  const days: string[] = [];
  const d = new Date(today + "T12:00:00Z");
  for (let i = n - 1; i >= 0; i--) days.push(new Date(d.getTime() - i * 86400000).toISOString().slice(0, 10));
  const sum = new Map<string, number>();
  for (const x of items) sum.set(x.date, (sum.get(x.date) ?? 0) + value(x));
  return days.map((k) => sum.get(k) ?? 0);
}

/** Soft line chart, like the one in Apple's glass cards: a smooth white line with a fading fill. */
export function Sparkline({ values, className = "", label }: { values: number[]; className?: string; label?: string }) {
  const id = useRef(`sp${Math.random().toString(36).slice(2, 8)}`).current;
  const v = values.length > 1 ? values : [0, ...(values.length ? values : [0])];
  const max = Math.max(...v, 0.0001);
  const min = Math.min(...v, 0);
  const pts = v.map((y, i) => [(i / (v.length - 1)) * 100, 28 - ((y - min) / (max - min || 1)) * 24] as const);
  // smooth curve through the points (Catmull-Rom as cubic Béziers)
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
  }
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={`spark ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L 100 30 L 0 30 Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

/** Round glass button with an arrow, for "see more" on a card. */
export function ArrowButton({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} aria-label={label} className="glass-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full no-underline">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 17L17 7M9 7h8v8" />
      </svg>
    </a>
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
  chart,
  href,
  hrefLabel,
}: {
  kicker: string;
  value: ReactNode;
  sub?: ReactNode;
  ring?: { pct: number; label: string; caption?: string };
  icon?: ReactNode;
  stats?: HeroStat[];
  action?: ReactNode;
  children?: ReactNode;
  chart?: { values: number[]; label: string; caption?: string };
  href?: string;
  hrefLabel?: string;
}) {
  const track = "rgba(255,255,255,0.2)";
  return (
    <section className="hero relative overflow-hidden rounded-[26px] px-5 py-5 lg:px-6 lg:py-6">
      <div className="relative flex items-center gap-5">
        <div className="min-w-0 flex-1">
          <p className="m-0 flex items-center gap-2 text-[14px] font-medium text-white/80">
            {icon && <span className="inline-flex text-white/90">{icon}</span>}
            {kicker}
          </p>
          <div className="num mt-2 text-[34px] leading-[1.05] font-light tracking-[-0.03em] text-white lg:text-[48px]">{value}</div>
          {sub && <div className="mt-1 text-[15px] leading-snug text-white/75">{sub}</div>}
          {stats && stats.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              {stats.slice(0, 2).map((s) => (
                <span key={s.label} className="inline-flex items-baseline gap-1.5 text-white/70">
                  {s.label}
                  <b className="num font-medium text-white">{s.value}</b>
                </span>
              ))}
            </div>
          )}
          {action && <div className="mt-4">{action}</div>}
        </div>
        {ring ? (
          <div className="flex shrink-0 flex-col items-center gap-1">
            <span className="lg:hidden">
              <PercentRing pct={ring.pct} size={94} stroke={7} color="#fff" track={track} textClass="num text-[20px] font-light text-white" label={ring.label} />
            </span>
            <span className="hidden lg:block">
              <PercentRing pct={ring.pct} size={116} stroke={8} color="#fff" track={track} textClass="num text-[24px] font-light text-white" label={ring.label} />
            </span>
            {ring.caption && <span className="text-[11px] font-medium text-white/65">{ring.caption}</span>}
          </div>
        ) : icon ? (
          <span aria-hidden="true" className="glass-circle hidden h-14 w-14 shrink-0 items-center justify-center rounded-full text-white sm:flex">
            {icon}
          </span>
        ) : null}
      </div>
      {(chart || href) && (
        <div className="relative mt-4 flex items-end gap-3">
          {chart ? (
            <div className="min-w-0 flex-1">
              {chart.values.some((x) => x > 0) ? (
                <>
                  <Sparkline values={chart.values} label={chart.label} className="block h-14 w-full lg:h-16" />
                  {chart.caption && <p className="m-0 mt-1.5 text-[12px] text-white/65">{chart.caption}</p>}
                </>
              ) : (
                chart.caption && <p className="m-0 text-[12px] text-white/65">{chart.caption}: nothing logged yet</p>
              )}
            </div>
          ) : (
            <span className="flex-1" />
          )}
          {href && <ArrowButton href={href} label={hrefLabel ?? "See more"} />}
        </div>
      )}
      {children && <div className="relative mt-4">{children}</div>}
    </section>
  );
}
