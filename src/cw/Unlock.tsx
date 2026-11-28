import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { CW_PRICE_LABEL, DEMO_MODE, demoUnlockProduct, productCheckoutLink } from "../lib/backend";
import { go } from "../lib/router";
import { Icon, Logo } from "../components/ui";
import { BuyNote } from "../screens/Legal";
import { BundleNudge } from "../components/Offers";

const FEATURES = [
  "Every assignment planned day by day before its deadline",
  "Automatic milestone breakdowns you can edit",
  "Deadline and “won't fit” warnings",
  "Calendar, progress tracking and group task tracking",
  "Shares study time with Exam Rescue, with no double-booking",
];

export function CwUnlock({ locked = false }: { locked?: boolean }) {
  const { account, setAccount, cwAccess, cwPlan, cw } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const link = account ? productCheckoutLink(account, "coursework") : null;

  const buy = () => {
    if (!account) return;
    if (link) window.location.href = link;
    else if (DEMO_MODE) {
      setAccount(demoUnlockProduct(account, "coursework"));
      go("cc");
    } else setMsg("Payments for Coursework Command aren't switched on yet. Please check back soon.");
  };

  if (cwAccess.kind === "paid" && !locked)
    return (
      <div className="min-h-screen bg-[var(--bg-F8FAFC)] flex items-center justify-center p-6">
        <div className="max-w-sm text-center flex flex-col gap-3">
          <span className="mx-auto text-[var(--tx-16A34A)]">{Icon.check(40)}</span>
          <h1 className="text-2xl font-extrabold m-0">You're unlocked</h1>
          <p className="text-[var(--tx-475569)] m-0">Your Coursework Command pass is active.</p>
          <button onClick={() => go("cc")} className="h-12 rounded-xl bg-[var(--bg-1D4ED8)] text-white font-bold mt-2">
            Back to my coursework
          </button>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-[var(--bg-F8FAFC)] flex justify-center">
      <div className="w-full max-w-[480px] flex flex-col min-h-screen bg-[var(--bg-FFFFFF)] lg:my-8 lg:rounded-3xl lg:overflow-hidden lg:min-h-0 lg:shadow-xl">
        <div className="bg-[var(--bg-14213D)] text-white px-6 pt-6 pb-7 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <Logo size={16} product="Coursework Command" />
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
            {locked ? "Your free trial has ended." : "Stay on top of every deadline."}
            <br />
            Keep it going.
          </h1>
          <div className="grid grid-cols-3 gap-2">
            {[
              [cwPlan.totals.active, "assignments"],
              [cwPlan.sessions.length, "sessions planned"],
              [cw.logs.length, "sessions logged"],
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
              <span className="font-extrabold">Coursework Command pass</span>
              <span className="text-xs text-[var(--tx-475569)]">12 months · pay once, no subscription</span>
            </span>
            <span className="font-extrabold text-lg">{CW_PRICE_LABEL}</span>
          </div>
          <BundleNudge tool="coursework" />
          <BuyNote />
          <div className="mt-auto flex flex-col gap-2">
            <button onClick={buy} className="h-14 rounded-2xl bg-[var(--bg-1D4ED8)] text-white font-bold text-[17px] flex items-center justify-center gap-2">
              {Icon.lock()} {DEMO_MODE && !link ? "Unlock (demo: no payment)" : "Unlock Coursework Command"}
            </button>
            <p className="m-0 text-xs text-[var(--tx-475569)] text-center">Secure checkout · VAT included · your assignments are kept</p>
            <p className="m-0 text-xs text-[var(--tx-475569)] text-center">Exam Rescue is a separate pass. Buying this one doesn't change it.</p>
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

/** Stripe sends the student here after paying; waits until the webhook has unlocked the product. */
export function CwPaymentReturn() {
  const { cwAccess, refresh } = useStore();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (cwAccess.kind === "paid") {
      const t = setTimeout(() => go("cc"), 1500);
      return () => clearTimeout(t);
    }
    if (tries >= 20) return;
    const t = setTimeout(() => {
      refresh().finally(() => setTries((n) => n + 1));
    }, 2500);
    return () => clearTimeout(t);
  }, [cwAccess, tries, refresh]);
  const paid = cwAccess.kind === "paid";
  return (
    <div className="min-h-screen bg-[var(--bg-14213D)] text-white flex items-center justify-center p-6">
      <div className="max-w-sm text-center flex flex-col gap-3 items-center" role="status">
        <Logo size={18} product="Coursework Command" />
        {paid ? (
          <>
            <span className="text-[#4ADE80] mt-4">{Icon.check(44)}</span>
            <h1 className="text-2xl font-extrabold m-0">You're unlocked!</h1>
            <p className="text-[#CBD5E1] m-0">Taking you back to your coursework…</p>
          </>
        ) : tries >= 20 ? (
          <>
            <h1 className="text-2xl font-extrabold m-0 mt-4">Still confirming your payment</h1>
            <p className="text-[#CBD5E1] m-0">This can take a minute. If you were charged, your pass will appear shortly. Refresh this page or contact us.</p>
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
