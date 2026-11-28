// Student Balance routes: #/sb, #/sb/work, income, expenses, budget, savings, balance, scenarios, settings, more, unlock, paid
import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { SbMore, SbShell } from "./SbShell";
import { SbSetup } from "./Setup";
import { SbOverview } from "./Overview";
import { SbWork } from "./Work";
import { SbIncome } from "./Income";
import { SbExpenses } from "./Expenses";
import { SbBudget } from "./Budget";
import { SbSavings } from "./Savings";
import { SbBalance } from "./Balance";
import { SbScenarios } from "./Scenarios";
import { SbSettings } from "./Settings";
import { PaidReturn, SbUnlock } from "./Unlock";

const PAGES: Record<string, () => JSX.Element> = {
  work: SbWork,
  income: SbIncome,
  expenses: SbExpenses,
  budget: SbBudget,
  savings: SbSavings,
  balance: SbBalance,
  scenarios: SbScenarios,
  settings: SbSettings,
  more: SbMore,
};

export function SbApp({ sub }: { sub?: string }) {
  const { sbAccess, sb, startTrial } = useStore();
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (sbAccess.kind === "none") startTrial("balance").catch((e) => setErr(e instanceof Error ? e.message : "Couldn't start your trial."));
  }, [sbAccess.kind, startTrial]);

  if (sbAccess.kind === "none")
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--bg-14213D)] text-white p-8 text-center" role="status">
        {err ? (
          <>
            <p className="font-bold m-0">Couldn't open Student Balance.</p>
            <p className="text-sm text-[#CBD5E1] m-0">{err}</p>
            <button className="underline" onClick={() => location.reload()}>
              Try again
            </button>
          </>
        ) : (
          "Opening Student Balance…"
        )}
      </div>
    );
  if (sub === "paid") return <PaidReturn next="sb" isPaid={sbAccess.kind === "paid"} name="Student Balance" />;
  if (sub === "unlock") return <SbUnlock />;
  if (sbAccess.kind === "expired" && sub !== "settings") return <SbUnlock locked />;
  if (!sb.setupDone) return <SbSetup />;
  const Page = (sub && PAGES[sub]) || SbOverview;
  return (
    <SbShell active={sub && PAGES[sub] ? sub : "overview"}>
      <Page />
    </SbShell>
  );
}
