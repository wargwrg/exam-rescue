import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { DEMO_MODE } from "../lib/backend";
import { OFFERS } from "../lib/pricing";
import { go } from "../lib/router";
import { Icon, Logo } from "../components/ui";
import { BuyNote } from "../screens/Legal";
import { BundleNudge, useBuy } from "../components/Offers";

const FEATURES = [
  "Shift planner with pay worked out for you",
  "Income, expenses, budgets and savings goals",
  "Work–study balance with clash warnings",
  "“What if I work more or less?” calculator",
  "Links up with Exam Rescue and Coursework Command",
];

export function SbUnlock({ locked = false }: { locked?: boolean }) {
  const { sbAccess, sb } = useStore();
  const { buy, msg } = useBuy();
  const offer = OFFERS.balance;
  if (sbAccess.kind === "paid" && !locked)
    return (
      <div className="min-h-screen bg-[var(--bg-F8FAFC)] flex items-center justify-center p-6">
        <div className="max-w-sm text-center flex flex-col gap-3">
          <span className="mx-auto text-[var(--tx-16A34A)]">{Icon.check(40)}</span>
          <h1 className="text-2xl font-extrabold m-0">You're unlocked</h1>
          <p className="text-[var(--tx-475569)] m-0">Your Student Balance pass is active.</p>
          <button onClick={() => go("sb")} className="h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold mt-2">
            Back to Student Balance
          </button>
        </div>
      </div>
    );
  return (
    <div className="min-h-screen bg-[var(--bg-F8FAFC)] flex justify-center">
      <div className="w-full max-w-[480px] flex flex-col min-h-screen bg-[var(--bg-FFFFFF)] lg:my-8 lg:rounded-3xl lg:overflow-hidden lg:min-h-0 lg:shadow-xl">
        <div className="bg-[var(--bg-14213D)] text-white px-6 pt-6 pb-7 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <Logo size={16} product="Student Balance" />
            {locked ? (
              <a href="#/hub" className="text-[#CBD5E1] text-sm font-semibold min-h-11 flex items-center">
                All tools
              </a>
            ) : (
              <button onClick={() => history.back()} className="text-[#CBD5E1] text-sm font-semibold min-h-11">
                Not now
              </button>
            )}
          </div>
          <h1 className="m-0 text-[28px] leading-tight font-extrabold tracking-tight">
            {locked ? "Your free trial has ended." : "Balance your shifts, money and studies."}
            <br />
            Keep it going.
          </h1>
          <div className="grid grid-cols-3 gap-2">
            {[
              [sb.shifts.length, "shifts planned"],
              [sb.expenses.length, "expenses logged"],
              [sb.goals.length, "savings goals"],
            ].map(([v, l]) => (
              <div key={l} className="bg-[var(--bg-1E2B4A)] rounded-xl p-2.5">
                <div className="text-xl font-extrabold">{v}</div>
                <div className="text-[11px] text-[#CBD5E1]">{l}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 px-6 py-5 flex flex-col gap-4">
          <ul className="list-none m-0 p-0 flex flex-col gap-2.5">
            {FEATURES.map((f) => (
              <li key={f} className="flex gap-2.5 text-sm leading-snug">
                <span className="text-[var(--tx-16A34A)] mt-0.5">{Icon.check()}</span>
                {f}
              </li>
            ))}
          </ul>
          <div className="border-2 border-[var(--bd-1D4ED8)] bg-[var(--bg-EFF6FF)] rounded-2xl px-4 py-3.5 flex items-center gap-3">
            <span className="flex-1 flex flex-col gap-0.5">
              <span className="font-extrabold">Student Balance pass</span>
              <span className="text-xs text-[var(--tx-475569)]">12 months · pay once, no subscription</span>
            </span>
            <span className="font-extrabold text-lg">{offer.label}</span>
          </div>
          <BundleNudge tool="balance" />
          <BuyNote />
          <div className="mt-auto flex flex-col gap-2">
            <button onClick={() => buy("balance", () => go("sb"))} className="h-14 rounded-2xl bg-[var(--bg-1D4ED8)] text-white font-bold text-[17px] flex items-center justify-center gap-2">
              {Icon.lock()} {DEMO_MODE && !offer.url ? "Unlock (demo: no payment)" : "Unlock Student Balance"}
            </button>
            <p className="m-0 text-xs text-[var(--tx-475569)] text-center">Secure checkout · VAT included · your data is kept</p>
            {msg && (
              <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)] text-center">
                {msg}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** After paying in Stripe: waits for the webhook to unlock, then continues. Used for Student Balance and bundles. */
export function PaidReturn({ next, isPaid, name }: { next: string; isPaid: boolean; name: string }) {
  const { refresh } = useStore();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (isPaid) {
      const t = setTimeout(() => go(next), 1500);
      return () => clearTimeout(t);
    }
    if (tries >= 20) return;
    const t = setTimeout(() => {
      refresh().finally(() => setTries((n) => n + 1));
    }, 2500);
    return () => clearTimeout(t);
  }, [isPaid, tries, refresh, next]);
  return (
    <div className="min-h-screen bg-[var(--bg-14213D)] text-white flex items-center justify-center p-6">
      <div className="max-w-sm text-center flex flex-col gap-3 items-center" role="status">
        <Logo size={18} subtitle={false} />
        {isPaid ? (
          <>
            <span className="text-[#4ADE80] mt-4">{Icon.check(44)}</span>
            <h1 className="text-2xl font-extrabold m-0">You're unlocked!</h1>
            <p className="text-[#CBD5E1] m-0">Taking you to {name}…</p>
          </>
        ) : tries >= 20 ? (
          <>
            <h1 className="text-2xl font-extrabold m-0 mt-4">Still confirming your payment</h1>
            <p className="text-[#CBD5E1] m-0">This can take a minute. If you were charged, your pass will appear shortly.</p>
            <button onClick={() => setTries(0)} className="h-11 px-5 rounded-xl bg-[var(--bg-1D4ED8)] font-bold mt-2">
              Check again
            </button>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold m-0 mt-4">Confirming your payment…</h1>
            <p className="text-[#CBD5E1] m-0">This usually takes a few seconds.</p>
          </>
        )}
      </div>
    </div>
  );
}
