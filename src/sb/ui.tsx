import type { ReactNode } from "react";
import { useMemo } from "react";
import { useStore } from "../lib/store";
import { formatMoney } from "../lib/sb/engine";
import { Card } from "../components/ui";
import { tx, bgc } from "../lib/theme";

export function useMoney() {
  const { sb } = useStore();
  return useMemo(() => formatMoney(sb.prefs.currency), [sb.prefs.currency]);
}

export const selectCls = "h-11 w-full border border-[var(--bd-CBD5E1)] rounded-[10px] px-3 text-[15px] bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] focus:outline-2 focus:outline-[var(--bd-2563EB)]";
export const textareaCls = "w-full border border-[var(--bd-CBD5E1)] rounded-[10px] px-3 py-2 text-[15px] bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)] focus:outline-2 focus:outline-[var(--bd-2563EB)]";

export function Stat({ label, value, sub, tone = "#1E3A8A" }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <Card className="p-3.5 lg:p-4 flex flex-col gap-0.5 min-w-0">
      <span className="text-[11px] font-extrabold text-[var(--tx-475569)] tracking-wide uppercase">{label}</span>
      <span className="num text-[24px] lg:text-[30px] font-bold tracking-tight truncate" style={{ color: tx(tone) }}>
        {value}
      </span>
      {sub && <span className="text-xs text-[var(--tx-475569)]">{sub}</span>}
    </Card>
  );
}

export const TONE_BG = { green: "#16A34A", amber: "#D97706", red: "#DC2626" } as const;

export function Alert({ level, children, href }: { level: "red" | "amber" | "blue"; children: ReactNode; href?: string }) {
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

/** Simple horizontal bars: label, value, optional second value (e.g. budget). */
export function HBars({ rows, fmt }: { rows: { label: string; value: number; color?: string; max?: number }[]; fmt: (n: number) => string }) {
  const top = Math.max(1, ...rows.map((r) => Math.max(r.value, r.max ?? 0)));
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div key={r.label} className="flex flex-col gap-1">
          <span className="flex justify-between text-xs">
            <b>{r.label}</b>
            <span className="text-[var(--tx-475569)]">{fmt(r.value)}</span>
          </span>
          <div className="h-2 rounded-full bg-[var(--bg-E2E8F0)] overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${(r.value / top) * 100}%`, background: r.color ?? "#1D4ED8" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export const fmtHours = (h: number) => {
  const m = Math.round(h * 60);
  if (m <= 0) return "0h";
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
};

export function Section({ title, right, children, className = "" }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={`p-4 flex flex-col gap-3 ${className}`}>
      <div className="flex justify-between items-center gap-2">
        <h2 className="m-0 text-[16px] font-extrabold tracking-tight">{title}</h2>
        {right}
      </div>
      {children}
    </Card>
  );
}

export function SmallButton({ children, onClick, primary = false, danger = false, label }: { children: ReactNode; onClick: () => void; primary?: boolean; danger?: boolean; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`min-h-10 px-3.5 rounded-xl text-sm font-bold flex items-center gap-1.5 ${primary ? "bg-[var(--bg-1D4ED8)] text-white" : danger ? "border border-[var(--bd-FECACA)] text-[var(--tx-B91C1C)] bg-[var(--bg-FFFFFF)]" : "border border-[var(--bd-CBD5E1)] bg-[var(--bg-FFFFFF)] text-[var(--tx-0F172A)]"}`}
    >
      {children}
    </button>
  );
}

/** Parses a money/number input; returns null if invalid. */
export function parseAmount(v: string, max = 1_000_000): number | null {
  if (String(v ?? "").trim() === "") return null;
  const n = Number(String(v).replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return Math.round(n * 100) / 100;
}
