// Coursework Command routes: #/cc, #/cc/assignments, #/cc/a/<id>, #/cc/calendar, #/cc/settings, #/cc/unlock, #/cc/paid
import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { CwShell } from "./CwShell";
import { CwDashboard } from "./Dashboard";
import { CwAssignments } from "./Assignments";
import { CwAssignmentDetail } from "./AssignmentDetail";
import { CwCalendar } from "./Calendar";
import { CwSettings } from "./Settings";
import { CwSetup } from "./Setup";
import { CwPaymentReturn, CwUnlock } from "./Unlock";

export function CwApp({ sub, arg }: { sub?: string; arg?: string }) {
  const { cwAccess, cw, startCourseworkTrial } = useStore();
  const [err, setErr] = useState<string | null>(null);

  // first visit: start the free trial
  useEffect(() => {
    if (cwAccess.kind === "none") startCourseworkTrial().catch((e) => setErr(e instanceof Error ? e.message : "Couldn't start your trial."));
  }, [cwAccess.kind, startCourseworkTrial]);

  if (cwAccess.kind === "none")
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--bg-14213D)] text-white p-8 text-center" role="status">
        {err ? (
          <>
            <p className="font-bold m-0">Couldn't open Coursework Command.</p>
            <p className="text-sm text-[#CBD5E1] m-0">{err}</p>
            <button className="underline" onClick={() => location.reload()}>
              Try again
            </button>
          </>
        ) : (
          "Opening Coursework Command…"
        )}
      </div>
    );

  if (sub === "paid") return <CwPaymentReturn />;
  if (sub === "unlock") return <CwUnlock />;
  if (cwAccess.kind === "expired" && sub !== "settings") return <CwUnlock locked />;
  if (!cw.setupDone) return <CwSetup />;

  const active = sub === "a" ? "assignments" : sub === "assignments" || sub === "calendar" || sub === "settings" ? sub : "dashboard";
  return (
    <CwShell active={active}>
      {sub === "a" && arg ? (
        <CwAssignmentDetail id={arg} />
      ) : sub === "assignments" ? (
        <CwAssignments />
      ) : sub === "calendar" ? (
        <CwCalendar />
      ) : sub === "settings" ? (
        <CwSettings />
      ) : (
        <CwDashboard />
      )}
    </CwShell>
  );
}
