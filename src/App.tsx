import { useEffect } from "react";
import { useStore } from "./lib/store";
import { useRoute } from "./lib/router";
import { Shell } from "./components/Shell";
import { Welcome } from "./screens/Welcome";
import { SetupExams } from "./screens/SetupExams";
import { SetupTime } from "./screens/SetupTime";
import { Today } from "./screens/Today";
import { PlanScreen } from "./screens/Plan";
import { Topics } from "./screens/Topics";
import { TopicDetail } from "./screens/TopicDetail";
import { Progress } from "./screens/Progress";
import { Settings } from "./screens/Settings";
import { PaymentReturn, Unlock } from "./screens/Unlock";
import { Hub, HubPaid } from "./screens/Hub";
import { CwApp } from "./cw/CwApp";
import { SbApp } from "./sb/SbApp";
import { Legal } from "./screens/Legal";
import { DEMO_MODE, demoGrant, hasStoredSession, offerLink, takeNextRoute, takePendingOffer } from "./lib/backend";
import { AppSkeleton } from "./components/fx";
import { OFFERS } from "./lib/pricing";
import { go } from "./lib/router";
import { Stats } from "./screens/Stats";
import { OWNER_EMAIL } from "./lib/backend";

export default function App() {
  const { loading, error, account, setAccount, data, access, cw, sb } = useStore();
  const parts = useRoute();
  const [page = "", arg] = parts;

  // after signing in, continue to the tool the student chose (e.g. Coursework Command)
  useEffect(() => {
    if (!account) return;
    // picked a pass on the sign-up page: go straight to checkout
    const offer = takePendingOffer();
    if (offer) {
      takeNextRoute();
      const link = offerLink(account, offer);
      if (link) {
        window.location.href = link;
        return;
      }
      if (DEMO_MODE) {
        setAccount(demoGrant(account, OFFERS[offer].tools));
        go("hub");
        return;
      }
    }
    const next = takeNextRoute();
    if (next && next !== parts.join("/")) go(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.userId]);

  if (loading)
    return hasStoredSession() ? (
      <AppSkeleton />
    ) : (
      <div className="min-h-screen bg-[#0B1630]" role="status" aria-label="Loading" />
    );
  if (error)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="font-bold">Something went wrong loading your data.</p>
        <p className="text-sm text-[var(--tx-475569)]">{error}</p>
        <button className="underline" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );

  // legal pages are open to everyone
  if (page === "legal") return <Legal page={arg} />;

  // not signed in / no trial yet
  if (!account) return page === "cc" ? <Welcome product="coursework" /> : page === "sb" ? <Welcome product="balance" /> : <Welcome />;

  // Clutch Up! home and Coursework Command have their own access rules, so they come before Exam Rescue's
  if (page === "stats" && account.email === OWNER_EMAIL) return <Stats />;
  if (page === "hub" && arg === "paid") return <HubPaid />;
  if (page === "hub") return <Hub />;
  if (page === "cc") return <CwApp sub={parts[1]} arg={parts[2]} />;
  if (page === "sb") return <SbApp sub={parts[1]} />;
  if (page === "" && !data.setupDone && (cw.setupDone || sb.setupDone)) return <Hub />;

  // first-time setup
  if (!data.setupDone) {
    if (page === "setup" && arg === "time") return <SetupTime />;
    if (page === "setup" && arg === "topics")
      return (
        <div className="min-h-screen bg-[var(--bg-F8FAFC)]">
          <main className="max-w-[720px] mx-auto px-5 pb-12">
            <Topics setup />
          </main>
        </div>
      );
    return <SetupExams />;
  }

  // back from Stripe checkout: wait for the payment to be confirmed
  if (page === "paid") return <PaymentReturn />;

  // trial over and not paid: only Unlock and Settings are available
  if (access?.kind === "expired" && page !== "settings") return <Unlock locked />;

  if (page === "setup" && arg === "time") return <SetupTime editing />;
  if (page === "setup" && arg === "exams") return <SetupExams editing />;
  if (page === "unlock") return <Unlock />;

  const active = ["plan", "topics", "progress", "settings", "topic"].includes(page) ? page : "today";
  return (
    <Shell active={active === "topic" ? "topics" : active}>
      {page === "plan" ? (
        <PlanScreen />
      ) : page === "topics" ? (
        <Topics />
      ) : page === "topic" && arg ? (
        <TopicDetail id={arg} />
      ) : page === "progress" ? (
        <Progress />
      ) : page === "settings" ? (
        <Settings />
      ) : (
        <Today />
      )}
    </Shell>
  );
}
