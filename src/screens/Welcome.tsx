import { useState } from "react";
import { DEMO_MODE, TRIAL_DAYS, sendMagicLink, setNextRoute, signInWithGoogle, startLocalTrial } from "../lib/backend";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { Icon, Logo, Sheet, inputCls } from "../components/ui";
import { LegalLinks } from "./Legal";

const COPY = {
  "exam-rescue": {
    name: "Exam Rescue",
    title: "Your revision plan, built for you.",
    body: "Tell us your exams, topics and free time. We plan every session until your last exam, and re-plan as you go.",
    points: ["A day-by-day plan in about 5 minutes", "Weakest topics first, every exam protected", "Re-plans itself when life gets in the way"],
    cta: "Try it free: build my plan",
    next: "setup/exams",
  },
  coursework: {
    name: "Coursework Command",
    title: "Your assignments. Your deadlines. Your plan.",
    body: "Add your assignments and how long they'll take. We break them into steps and plan the work around your week, and your revision if you use Exam Rescue.",
    points: ["First assignment planned in under 5 minutes", "Big projects split into clear milestones", "Warnings before a deadline gets tight"],
    cta: "Try it free: add my first assignment",
    next: "cc",
  },
  balance: {
    name: "Student Balance",
    title: "Balance your shifts, your money and your studies.",
    body: "Plan your shifts and see your pay worked out, track spending and savings, and check that work still leaves time to study.",
    points: ["Shift pay worked out for you, breaks and night shifts included", "Budgets and savings goals that update as you go", "Warnings when work squeezes out study time"],
    cta: "Try it free: set up in under 10 minutes",
    next: "sb",
  },
} as const;

export function Welcome({ product = "exam-rescue" }: { product?: keyof typeof COPY }) {
  const { setAccount } = useStore();
  const [signIn, setSignIn] = useState<null | "new" | "existing">(null);
  const c = COPY[product];

  const start = () => {
    if (DEMO_MODE) {
      setAccount(startLocalTrial());
      go(c.next);
    } else {
      setNextRoute(c.next);
      setSignIn("new");
    }
  };

  return (
    <div className="min-h-screen bg-[#14213D] text-white flex justify-center">
      <div className="w-full max-w-[440px] px-7 pt-16 pb-10 flex flex-col min-h-screen">
        <Logo size={20} product={c.name} />
        <h1 className="mt-14 text-[36px] leading-[1.1] font-extrabold tracking-tight">{c.title}</h1>
        <p className="mt-4 text-base leading-relaxed text-[#CBD5E1]">{c.body}</p>
        <ul className="mt-7 flex flex-col gap-2.5 text-sm text-[#E2E8F0]">
          {c.points.map((t) => (
            <li key={t} className="flex gap-2.5 items-center">
              <span className="text-[#4ADE80]">{Icon.check()}</span>
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-10 flex flex-col gap-3">
          <button onClick={start} className="h-14 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-[17px]">
            {c.cta}
          </button>
          <p className="m-0 text-[13px] text-[#CBD5E1] text-center">Free for {TRIAL_DAYS} days · no card needed</p>
          {!DEMO_MODE && (
            <button onClick={() => { setNextRoute(c.next === "setup/exams" ? null : c.next); setSignIn("existing"); }} className="h-[52px] rounded-2xl border border-[#475569] text-white font-semibold text-[15px] mt-2">
              I already have an account
            </button>
          )}
        </div>
        <p className="mt-5 text-xs text-[#94A3B8] text-center">
          {DEMO_MODE ? "Demo mode: your data is saved in this browser only." : "One Clutch Up! account for every tool. Sign in with email or Google."}
        </p>
        <p className="mt-3 text-xs text-[#93C5FD] text-center font-semibold flex flex-wrap justify-center gap-x-3 gap-y-1">
          {product !== "exam-rescue" && <a href="#/" className="text-[#93C5FD]">Exam Rescue: revision planner</a>}
          {product !== "coursework" && <a href="#/cc" className="text-[#93C5FD]">Coursework Command: assignments</a>}
          {product !== "balance" && <a href="#/sb" className="text-[#93C5FD]">Student Balance: work and money</a>}
        </p>
        <LegalLinks dark className="mt-4" />
      </div>
      <SignInSheet mode={signIn} onClose={() => setSignIn(null)} />
    </div>
  );
}

function SignInSheet({ mode, onClose }: { mode: null | "new" | "existing"; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await sendMagicLink(email.trim());
      setSent(true);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't send the link.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={!!mode} onClose={onClose} title={mode === "new" ? "Start your free trial" : "Welcome back"}>
      {sent ? (
        <p className="text-[15px] leading-relaxed text-[#334155]">
          Check <b>{email}</b> for a sign-in link. Open it on this device and you'll land straight in your plan.
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3 text-[#0F172A]">
          <label htmlFor="email" className="text-sm font-semibold text-[#334155]">
            Email
          </label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@school.com" className={inputCls + " h-[52px]"} />
          <button disabled={busy} type="submit" className="h-[52px] rounded-2xl bg-[#2563EB] text-white font-bold disabled:opacity-60">
            {busy ? "Sending…" : "Email me a sign-in link"}
          </button>
          <div className="flex items-center gap-3 text-xs text-[#64748B] my-1">
            <span className="flex-1 h-px bg-[#E2E8F0]" />
            or
            <span className="flex-1 h-px bg-[#E2E8F0]" />
          </div>
          <button type="button" onClick={() => signInWithGoogle().catch((x) => setErr(String(x.message ?? x)))} className="h-[52px] rounded-2xl border border-[#CBD5E1] font-semibold">
            Continue with Google
          </button>
          {err && (
            <p role="alert" className="text-sm text-[#B91C1C]">
              {err}
            </p>
          )}
          <p className="text-xs text-[#64748B]">No password needed. Your {TRIAL_DAYS}-day free trial starts when you first sign in. By continuing you agree to the{" "}
            <a className="underline" href="#/legal/terms">Terms</a> and <a className="underline" href="#/legal/privacy">Privacy policy</a>.
          </p>
        </form>
      )}
    </Sheet>
  );
}
