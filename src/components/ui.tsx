import { useEffect, type ReactNode } from "react";
import type { PriorityLabel } from "../lib/engine";

// ---------------------------------------------------------------- icons (inline, stroke)
const P = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
export const Icon = {
  today: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></svg>
  ),
  plan: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
  ),
  topics: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></svg>
  ),
  progress: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
  ),
  gear: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>
  ),
  check: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} strokeWidth={3} aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
  ),
  back: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
  ),
  plus: (s = 20) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} strokeWidth={2.5} aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
  ),
  search: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
  ),
  alert: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></svg>
  ),
  lock: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
  ),
  trash: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
  ),
  x: (s = 20) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
  ),
  apps: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
  ),
  clock: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
  ),
  users: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M21.5 20a6.5 6.5 0 00-4-6" /></svg>
  ),
  edit: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
  ),
  up: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
  ),
  down: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
  ),
  flag: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M5 21V4h11l-2 4 2 4H5" /></svg>
  ),
  dashboard: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="3" y="3" width="8" height="9" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="14" width="8" height="7" rx="1.5" /></svg>
  ),
  chevron: (s = 18) => (
    <svg width={s} height={s} viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
  ),
};

// ---------------------------------------------------------------- brand
export function Logo({ dark = true, size = 20, subtitle = true, product = "Exam Rescue" }: { dark?: boolean; size?: number; subtitle?: boolean; product?: string }) {
  // Wordmark images live in /public/brand. White version on dark backgrounds, blue version on light ones.
  const src = dark ? "/brand/clutchup-white.png" : "/brand/clutchup-blue.png";
  return (
    <div className="flex flex-col items-start gap-1.5">
      <img src={src} alt="Clutch Up!" style={{ height: size * 1.4, width: "auto" }} draggable={false} />
      {subtitle && (
        <span className={`font-semibold tracking-wide ${dark ? "text-white/75" : "text-[var(--tx-0038D1)]"}`} style={{ fontSize: size * 0.62 }}>
          {product}
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- small pieces
export function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />;
}

/** Priority labels: a quiet glass pill with a small coloured dot. */
const BADGE_DOT: Record<string, string> = {
  High: "#FF6B5E",
  Medium: "#FFC44D",
  Low: "#8EC5FF",
  Mastered: "#5EE08A",
  "Past paper": "#C9A6FF",
  Buffer: "rgba(255,255,255,0.7)",
};
export function GlassTag({ dot, children }: { dot: string; children: ReactNode }) {
  return (
    <span className="glass-tag inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11px] font-medium text-white">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: dot, boxShadow: `0 0 6px ${dot}` }} />
      {children}
    </span>
  );
}
export function Badge({ label }: { label: PriorityLabel | "Past paper" | "Buffer" }) {
  return <GlassTag dot={BADGE_DOT[label]}>{label}</GlassTag>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`ui-card bg-[var(--bg-FFFFFF)] border border-[var(--bd-E2E8F0)] rounded-2xl ${className}`}>{children}</div>;
}

export function Bar({ pct, color = "#3B82F6", h = 8 }: { pct: number; color?: string; h?: number }) {
  const p = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  return (
    <div aria-hidden="true" className="glow-track w-full" style={{ height: Math.max(8, h + 4) }}>
      {p > 0 && (
        <div
          className="glow-fill bar-fill"
          style={{ width: `max(${p}%, ${Math.max(8, h + 4) - 4}px)`, ["--c" as string]: color, ["--p" as string]: p / 100 }}
        />
      )}
    </div>
  );
}

/** Slider: the same lit glass channel as the progress bars, with a real (accessible) range input on top. */
export function Range(p: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
  className?: string;
}) {
  const f = p.max > p.min ? Math.max(0, Math.min(1, (p.value - p.min) / (p.max - p.min))) : 0;
  return (
    <div className={`glass-range relative flex h-8 items-center ${p.className ?? ""}`}>
      <div aria-hidden="true" className="glow-track w-full" style={{ height: 12 }}>
        <div className="glow-fill" style={{ width: `calc(10px + (100% - 20px) * ${f})`, ["--p" as string]: f, ["--c" as string]: "#fff" }} />
      </div>
      <input
        type="range"
        min={p.min}
        max={p.max}
        step={p.step ?? 1}
        value={p.value}
        aria-label={p.label}
        onChange={(e) => p.onChange(Number(e.target.value))}
        className="range-overlay absolute inset-0 h-full w-full"
      />
    </div>
  );
}

export function PrimaryButton(p: { children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit"; className?: string }) {
  return (
    <button
      type={p.type ?? "button"}
      onClick={p.onClick}
      disabled={p.disabled}
      className={`h-[54px] w-full rounded-2xl bg-[var(--bg-2563EB)] hover:bg-[var(--hv-1D4ED8)] disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 ${p.className ?? ""}`}
    >
      {p.children}
    </button>
  );
}

export function SecondaryButton(p: { children: ReactNode; onClick?: () => void; className?: string; type?: "button" | "submit" }) {
  return (
    <button
      type={p.type ?? "button"}
      onClick={p.onClick}
      className={`min-h-11 px-4 rounded-xl border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] font-semibold text-sm flex items-center justify-center gap-1.5 hover:bg-[var(--hv-F8FAFC)] ${p.className ?? ""}`}
    >
      {p.children}
    </button>
  );
}

/** Segmented control with a glass thumb that slides to the chosen option. */
export function Segmented<T extends string | number>(p: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const n = p.options.length;
  const idx = Math.max(0, p.options.findIndex((o) => o.value === p.value));
  const found = p.options.some((o) => o.value === p.value);
  return (
    <div role="group" aria-label={p.label} className="seg-track relative grid rounded-[14px] p-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      <span
        aria-hidden="true"
        className="seg-thumb absolute top-1 bottom-1 left-1 rounded-[11px]"
        style={{ width: `calc((100% - 8px) / ${n})`, transform: `translateX(${idx * 100}%)`, opacity: found ? 1 : 0 }}
      />
      {p.options.map((o) => {
        const on = o.value === p.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={on}
            onClick={() => p.onChange(o.value)}
            className={`relative z-[1] h-10 rounded-[11px] text-[15px] transition-colors duration-300 ${on ? "font-semibold text-white" : "font-medium text-white/70 hover:text-white"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper(p: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; label: string; suffix?: string }) {
  const step = p.step ?? 0.5;
  const set = (v: number) => p.onChange(Math.max(p.min ?? 0, Math.min(p.max ?? 24, Math.round(v * 100) / 100)));
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label={`Less ${p.label}`} onClick={() => set(p.value - step)} className="w-9 h-9 rounded-[10px] border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] text-lg">−</button>
      <span className="w-12 text-center font-bold text-[15px]">
        {p.value}
        {p.suffix ?? "h"}
      </span>
      <button type="button" aria-label={`More ${p.label}`} onClick={() => set(p.value + step)} className="w-9 h-9 rounded-[10px] border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] text-lg">+</button>
    </div>
  );
}

export function Toggle(p: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={p.on}
      aria-label={p.label}
      onClick={() => p.onChange(!p.on)}
      className={`toggle relative w-12 h-7 rounded-full shrink-0 ${p.on ? "toggle-on bg-[var(--bg-2563EB)]" : "bg-[var(--bg-CBD5E1)]"}`}
    >
      <span className={`absolute top-[3px] w-[22px] h-[22px] rounded-full bg-[var(--bg-FFFFFF)] shadow-sm transition-all ${p.on ? "right-[3px]" : "left-[3px]"}`} />
    </button>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-bold text-[var(--tx-475569)] tracking-wide uppercase">
      {children}
    </label>
  );
}

export const inputCls =
  "h-11 w-full border border-[var(--bd-CBD5E1)] rounded-[10px] px-3 text-[15px] bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] focus:outline-2 focus:outline-[var(--bd-2563EB)]";

/** Bottom sheet on phones, centred dialog on laptops. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center">
      <button aria-label="Close" className="sheet-overlay absolute inset-0 bg-[#020617]/55 backdrop-blur-[2px]" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet-panel relative w-full lg:max-w-lg bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] rounded-t-3xl lg:rounded-3xl px-6 pt-3 pb-7 max-h-[92vh] overflow-y-auto shadow-[0_-10px_40px_-12px_rgba(2,6,23,0.35)] border-t border-[var(--card-border)]"
      >
        <div aria-hidden="true" className="w-10 h-[5px] rounded-full bg-[var(--bg-CBD5E1)] mx-auto mb-3 lg:hidden" />
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="w-11 h-11 -mr-3 flex items-center justify-center text-[var(--tx-475569)]">
            {Icon.x()}
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function PageHeader({ eyebrow, title, right }: { eyebrow?: ReactNode; title: string; right?: ReactNode }) {
  return (
    <header className="pt-7 pb-5 flex justify-between items-end gap-3">
      <div className="flex flex-col gap-1">
        {eyebrow && <span className="text-[13px] font-semibold text-[var(--accent-text,var(--tx-475569))]">{eyebrow}</span>}
        <h1 className="m-0 text-[36px] lg:text-[44px] leading-[1.05] font-medium tracking-[-0.025em]">{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function BackHeader({ onBack, children }: { onBack: () => void; children?: ReactNode }) {
  return (
    <header className="pt-4 pb-2 flex items-center gap-1.5">
      <button aria-label="Back" onClick={onBack} className="w-11 h-11 -ml-3 flex items-center justify-center text-[var(--tx-0F172A)]">
        {Icon.back()}
      </button>
      {children}
    </header>
  );
}

export function fmtH(h: number) {
  return `${Math.round(h * 10) / 10}h`;
}
