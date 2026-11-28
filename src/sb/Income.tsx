import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { fmtShort } from "../lib/dates";
import { addMonths, calcShift, isWorked, monthMoney, monthOf, r2 } from "../lib/sb/engine";
import { Icon, PageHeader } from "../components/ui";
import { AppsLink } from "../components/Tools";
import { PaymentSheet } from "./Sheets";
import { Section, Stat, useMoney } from "./ui";
import { Hero, Num } from "../components/fx";
import { SbIcon } from "./SbShell";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function SbIncome() {
  const { sb, today, nowMinutes } = useStore();
  const fmt = useMoney();
  const [edit, setEdit] = useState<string | null | undefined>(undefined);
  const month = monthOf(today);
  const mm = monthMoney(sb, month, today, nowMinutes);
  const future = useMemo(() => r2(sb.shifts.filter((s) => s.status !== "cancelled" && !isWorked(sb, s, today, nowMinutes)).reduce((a, s) => a + calcShift(sb, s).gross, 0)), [sb, today, nowMinutes]);
  const workedAll = sb.shifts.filter((s) => isWorked(sb, s, today, nowMinutes)).reduce((a, s) => a + calcShift(sb, s).gross, 0);
  const receivedAll = sb.payments.reduce((a, p) => a + p.amount, 0);
  const pending = r2(Math.max(0, workedAll - receivedAll));
  const keep = 1 - sb.prefs.deductionPct / 100;
  const history = Array.from({ length: 6 }, (_, i) => monthMoney(sb, addMonths(month, -i), today, nowMinutes));
  const payments = [...sb.payments].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader
        eyebrow="Expected and received pay"
        title="Income"
        right={
          <div className="flex items-center gap-1">
            <button onClick={() => setEdit(null)} className="h-11 px-3.5 rounded-xl bg-[#1D4ED8] text-white font-bold text-sm flex items-center gap-1.5">
              {Icon.plus(18)} Pay received
            </button>
            <AppsLink />
          </div>
        }
      />
      <div className="flex flex-col gap-4">
        <Hero
          kicker="Received this month"
          value={<Num value={mm.received} format={fmt} />}
          sub={`${fmt(mm.workedGross)} worked so far · ${fmt(future)} still to come`}
          ring={mm.scheduledGross > 0 ? { pct: Math.min(100, (mm.workedGross / mm.scheduledGross) * 100), label: "Share of this month's shifts already worked", caption: "month worked" } : undefined}
          icon={SbIcon.income(30)}
          stats={[
            { label: "Scheduled", value: fmt(mm.scheduledGross) },
            { label: "Worked", value: fmt(mm.workedGross) },
            { label: "Still to come", value: fmt(future) },
          ]}
        />
        {pending > 0 && (
          <div className="bg-[var(--bg-FEF3C7)] text-[var(--tx-78350F)] rounded-xl px-3 py-2.5 text-[13px] font-semibold">
            Worked but not yet recorded as paid: {fmt(pending)}. If you've been paid, record it. If not, it may be on your next payslip.
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
          <Section title="Month by month">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--tx-475569)]">
                    <th className="py-1 font-bold">Month</th>
                    <th className="py-1 font-bold text-right">Worked (gross)</th>
                    <th className="py-1 font-bold text-right">Received</th>
                    <th className="py-1 font-bold text-right">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => {
                    const diff = r2(h.received - h.workedGross);
                    return (
                      <tr key={h.month} className="border-t border-[var(--bd-F1F5F9)]">
                        <td className="py-2 font-semibold">{MONTHS[Number(h.month.slice(5)) - 1].slice(0, 3)} {h.month.slice(0, 4)}</td>
                        <td className="py-2 text-right">{fmt(h.workedGross)}</td>
                        <td className="py-2 text-right">{fmt(h.received)}</td>
                        <td className={`py-2 text-right font-bold ${diff < -0.005 ? "text-[var(--tx-B91C1C)]" : diff > 0.005 ? "text-[var(--tx-15803D)]" : "text-[var(--tx-475569)]"}`}>{diff > 0 ? "+" : ""}{fmt(diff)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="m-0 text-xs text-[var(--tx-475569)]">Pay often arrives the month after you work, and tax or deductions make it lower than gross. A difference isn't always a mistake, but it's worth checking your payslip.</p>
          </Section>
          <div className="flex flex-col gap-4">
            <Section title="Estimated take-home">
              {sb.prefs.deductionPct > 0 ? (
                <>
                  <span className="text-sm">
                    This month's scheduled pay after your {sb.prefs.deductionPct}% deduction estimate: <b>{fmt(mm.scheduledGross * keep)}</b>
                  </span>
                  <p className="m-0 text-xs text-[var(--tx-475569)]">This is a rough estimate using the percentage you set, not a tax calculation. Your payslip shows the real amount.</p>
                </>
              ) : (
                <p className="m-0 text-sm text-[var(--tx-475569)]">
                  All amounts are gross (before tax and deductions). To see a rough take-home estimate, set your own deduction percentage in{" "}
                  <a href="#/sb/settings" className="text-[var(--tx-1D4ED8)] font-bold">
                    Settings
                  </a>
                  .
                </p>
              )}
            </Section>
            <Section title="Payments received">
              {payments.length === 0 && <p className="m-0 text-sm text-[var(--tx-475569)]">No payments recorded yet.</p>}
              <ul className="list-none m-0 p-0 flex flex-col">
                {payments.slice(0, 30).map((p) => (
                  <li key={p.id}>
                    <button onClick={() => setEdit(p.id)} className="w-full flex items-center gap-3 text-left text-sm py-2 border-b border-[var(--bd-F1F5F9)]">
                      <span className="w-14 text-xs font-bold text-[var(--tx-475569)]">{fmtShort(p.date)}</span>
                      <span className="flex-1 min-w-0 truncate">
                        {sb.jobs.find((j) => j.id === p.jobId)?.name ?? "Other income"}
                        {p.note && <span className="text-[var(--tx-475569)]"> · {p.note}</span>}
                      </span>
                      <b className="text-[var(--tx-15803D)]">{fmt(p.amount)}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </div>
      </div>
      <PaymentSheet open={edit !== undefined} onClose={() => setEdit(undefined)} editId={edit ?? null} />
    </>
  );
}
