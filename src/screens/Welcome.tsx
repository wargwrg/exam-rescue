// Sign-up page for every Clutch Up! tool: pitch and sign-up, an interactive preview, how it works,
// pricing (pick a pass before signing up; checkout opens right after sign-in), FAQ.
import { useState, type ReactNode } from "react";
import { DEMO_MODE, GOOGLE_SIGNIN, TRIAL_DAYS, demoGrant, pendingRef, sendMagicLink, setNextRoute, setPendingOffer, signInWithGoogle, startLocalTrial } from "../lib/backend";
import { OFFERS, PASS_MONTHS, PRICES, TOOL_NAMES, money, type OfferId, type ToolId } from "../lib/pricing";
import { LEGAL } from "../lib/legal";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { Icon, Logo, Sheet } from "../components/ui";
import { LegalLinks } from "./Legal";
import { Preview } from "./welcome/Previews";

type Product = ToolId;

const COPY: Record<
  Product,
  {
    name: string;
    short: string;
    tag: string;
    href: string;
    accent: string;
    soft: string;
    title: ReactNode;
    body: string;
    points: { t: string; d: string }[];
    steps: { t: string; d: string }[];
    next: string;
  }
> = {
  "exam-rescue": {
    name: "Exam Rescue",
    short: "Exams",
    tag: "Revision planner",
    href: "#/",
    accent: "#3B82F6",
    soft: "rgba(59,130,246,0.16)",
    title: (
      <>
        Your revision plan, <span className="text-[#93C5FD]">built for you.</span>
      </>
    ),
    body: "Tell us your exams, topics and free time. We plan every session until your last exam, and re-plan as you go.",
    points: [
      { t: "Plan in 5 minutes", d: "Day by day, up to your last exam" },
      { t: "Weakest topics first", d: "Every exam gets the time it needs" },
      { t: "Re-plans itself", d: "Missed a day? Your plan adjusts" },
    ],
    steps: [
      { t: "Add your exams", d: "Subjects, exam dates and the topics in each one. Rate how confident you feel." },
      { t: "Tell us your free time", d: "Which days and how long you can study. Busy weeks are fine." },
      { t: "Follow today's plan", d: "Tick sessions off. Miss one and the plan rebuilds around it." },
    ],
    next: "setup/exams",
  },
  coursework: {
    name: "Coursework Command",
    short: "Coursework",
    tag: "Assignments & deadlines",
    href: "#/cc",
    accent: "#F59E0B",
    soft: "rgba(245,158,11,0.16)",
    title: (
      <>
        Every deadline, <span className="text-[#FCD34D]">under control.</span>
      </>
    ),
    body: "Add your assignments and how long they'll take. We break them into steps and plan the work around your week, and your revision if you use Exam Rescue.",
    points: [
      { t: "Set up in 5 minutes", d: "Your first assignment planned fast" },
      { t: "Clear milestones", d: "Big projects split into steps" },
      { t: "Early warnings", d: "Know before a deadline gets tight" },
    ],
    steps: [
      { t: "Add your assignments", d: "Pick a type (essay, lab report, project) and the deadline." },
      { t: "Get clear steps", d: "Each one is split into milestones with time to spend on each." },
      { t: "Do what's next", d: "Your week shows exactly what to work on, most urgent first." },
    ],
    next: "cc",
  },
  balance: {
    name: "Student Balance",
    short: "Balance",
    tag: "Work, money & study",
    href: "#/sb",
    accent: "#22C55E",
    soft: "rgba(34,197,94,0.16)",
    title: (
      <>
        Work, money and study, <span className="text-[#86EFAC]">in balance.</span>
      </>
    ),
    body: "Plan your shifts and see your pay worked out, track spending and savings, and check that work still leaves time to study.",
    points: [
      { t: "Pay worked out", d: "Breaks and night shifts included" },
      { t: "Budgets that update", d: "Savings goals you can see move" },
      { t: "Study time protected", d: "Warnings when work takes over" },
    ],
    steps: [
      { t: "Add your shifts", d: "Hours, breaks and pay rate. Night shifts across midnight are handled." },
      { t: "Track your money", d: "Spending, bills and savings goals, all in one budget." },
      { t: "Check your balance", d: "See if work still leaves enough time for classes and study." },
    ],
    next: "sb",
  },
};

const ORDER: Product[] = ["exam-rescue", "coursework", "balance"];
const TOOL_ACCENT: Record<ToolId, string> = { "exam-rescue": "#3B82F6", coursework: "#F59E0B", balance: "#22C55E" };

const listTools = (ts: ToolId[]) => {
  const n = ts.map((t) => TOOL_NAMES[t]);
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0];
};

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export function Welcome({ product = "exam-rescue" }: { product?: Product }) {
  const c = COPY[product];
  const { setAccount } = useStore();
  const [buying, setBuying] = useState<OfferId | null>(null);

  // signed out: ask for an account first, then checkout opens on its own (see App)
  const pick = (offer: OfferId) => {
    if (DEMO_MODE) {
      setAccount(demoGrant(startLocalTrial(), OFFERS[offer].tools));
      go("hub");
      return;
    }
    setBuying(offer);
  };

  return (
    <div data-theme="classic" className="relative min-h-screen overflow-hidden bg-[#0B1630] text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {/* background: soft glows in the tool's colour and a faint grid */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[1100px]">
        <div className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full blur-3xl opacity-60" style={{ background: c.soft }} />
        <div className="absolute top-[300px] -right-32 h-[560px] w-[560px] rounded-full blur-3xl opacity-50" style={{ background: "rgba(37,99,235,0.22)" }} />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(ellipse at 30% 20%, black 20%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse at 30% 20%, black 20%, transparent 70%)",
          }}
        />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1180px] flex-col px-5 sm:px-8">
        <header className="flex flex-col gap-4 pt-6 pb-2 sm:flex-row sm:items-center sm:justify-between">
          <a href="#/" aria-label="Clutch Up! home">
            <Logo size={18} subtitle={false} />
          </a>
          <ToolTabs active={product} />
        </header>

        <main className="flex-1">
          {/* ------------------------------------------------ hero */}
          <div id="start" className="grid scroll-mt-6 gap-10 pt-8 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start lg:gap-14 lg:pt-12">
            <section className="flex flex-col">
              <span
                className="inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
                style={{ borderColor: c.accent + "55", background: c.soft, color: "#E2E8F0" }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.accent }} />
                {c.name} · {c.tag}
              </span>
              <h1 className="mt-5 text-[38px] leading-[1.05] font-extrabold tracking-[-0.02em] sm:text-[48px] lg:text-[54px]">{c.title}</h1>
              <p className="mt-4 max-w-[520px] text-[16px] leading-relaxed text-[#B8C4D9] sm:text-[17px]">{c.body}</p>

              <div className="mt-7 max-w-[460px]">{DEMO_MODE ? <DemoStart next={c.next} /> : <SignUpCard product={product} onPickBundle={() => scrollToId("pricing")} />}</div>

              <ul className="mt-8 grid max-w-[520px] gap-3 sm:grid-cols-3">
                {c.points.map((p) => (
                  <li key={p.t} className="flex gap-2.5 sm:flex-col sm:gap-1.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ background: c.soft, color: c.accent }}>
                      {Icon.check(13)}
                    </span>
                    <span className="text-sm leading-snug">
                      <b className="block font-semibold text-white">{p.t}</b>
                      <span className="text-[#94A3B8]">{p.d}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-label={`Try ${c.name}`} className="relative lg:sticky lg:top-8">
              <Preview product={product} />
            </section>
          </div>

          {/* ------------------------------------------------ how it works */}
          <section aria-labelledby="how" className="border-t border-white/10 py-14">
            <SectionHead id="how" eyebrow="How it works" title={`${c.name} in three steps`} />
            <ol className="mt-8 grid list-none gap-4 p-0 md:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s.t} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full text-[15px] font-extrabold text-[#0B1630]" style={{ background: c.accent }}>
                    {i + 1}
                  </span>
                  <p className="m-0 mt-4 text-[17px] font-bold">{s.t}</p>
                  <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-[#94A3B8]">{s.d}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* ------------------------------------------------ pricing */}
          <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-6 border-t border-white/10 py-14">
            <SectionHead
              id="pricing-title"
              eyebrow="Pricing"
              title="Pay once. Use it all year."
              sub={`Start with a free ${TRIAL_DAYS}-day trial. When you're ready, pick a ${PASS_MONTHS}-month pass. No subscription, nothing renews.`}
            />
            <Pricing product={product} onPick={pick} />
          </section>

          {/* ------------------------------------------------ FAQ */}
          <section aria-labelledby="faq" className="border-t border-white/10 py-14">
            <SectionHead id="faq" eyebrow="Questions" title="Good to know" />
            <Faq />
          </section>

          {/* ------------------------------------------------ last call */}
          <section className="mb-10 rounded-[32px] border border-white/10 p-7 text-center sm:p-10" style={{ background: `linear-gradient(135deg, ${c.soft}, rgba(37,99,235,0.12))` }}>
            <p className="m-0 text-[26px] font-extrabold leading-tight sm:text-[32px]">Ready to get on top of it?</p>
            <p className="m-0 mt-2 text-[15px] text-[#B8C4D9]">
              {TRIAL_DAYS} days free. No card needed. Set up in minutes.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  scrollToId("start");
                  setTimeout(() => document.getElementById("email")?.focus({ preventScroll: true }), 500);
                }}
                className="h-12 rounded-xl bg-[#2563EB] px-6 text-[16px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(37,99,235,0.9)] hover:bg-[#1D4ED8]"
              >
                Start free trial
              </button>
              <button type="button" onClick={() => scrollToId("pricing")} className="h-12 rounded-xl border border-white/25 px-6 text-[16px] font-semibold text-white hover:bg-white/10">
                Pick a bundle
              </button>
            </div>
          </section>
        </main>

        <footer className="flex flex-col items-center gap-3 border-t border-white/10 py-6 text-center">
          <p className="m-0 text-xs text-[#94A3B8]">
            {DEMO_MODE ? "Demo mode: your data is saved in this browser only." : "One Clutch Up! account for all three tools · Made in Malta"}
          </p>
          <LegalLinks dark />
        </footer>
      </div>

      <Sheet open={!!buying} onClose={() => setBuying(null)} title={buying ? `Get ${OFFERS[buying].name}` : ""}>
        {buying && (
          <>
            <p className="m-0 mb-4 text-[14px] leading-relaxed text-[#475569]">
              <b className="text-[#0F172A]">{OFFERS[buying].label}</b> for {PASS_MONTHS} months of {listTools(OFFERS[buying].tools)}. Create your free account
              first, then you'll go straight to secure checkout.
            </p>
            <SignUpCard product={product} offer={buying} bare />
          </>
        )}
      </Sheet>
    </div>
  );
}

function SectionHead({ id, eyebrow, title, sub }: { id: string; eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="max-w-[640px]">
      <p className="m-0 text-[12px] font-bold tracking-[0.14em] text-[#93C5FD] uppercase">{eyebrow}</p>
      <h2 id={id} className="m-0 mt-2 text-[28px] leading-tight font-extrabold tracking-tight sm:text-[34px]">
        {title}
      </h2>
      {sub && <p className="m-0 mt-3 text-[15px] leading-relaxed text-[#B8C4D9]">{sub}</p>}
    </div>
  );
}

/** Switch between the three tools' sign-up pages. */
function ToolTabs({ active }: { active: Product }) {
  return (
    <nav aria-label="Clutch Up! tools" className="flex w-full justify-between rounded-full border border-white/10 bg-white/5 p-1 backdrop-blur sm:w-auto sm:justify-start">
      {ORDER.map((id) => {
        const t = COPY[id];
        const on = id === active;
        return (
          <a
            key={id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold no-underline transition sm:flex-none sm:px-3.5 sm:text-[13px] ${
              on ? "bg-white text-[#0B1630]" : "text-[#CBD5E1] hover:text-white"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.accent }} />
            <span className="sm:hidden">{t.short}</span>
            <span className="hidden sm:inline">{t.name}</span>
          </a>
        );
      })}
    </nav>
  );
}

function DemoStart({ next }: { next: string }) {
  const { setAccount } = useStore();
  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={() => {
          setAccount(startLocalTrial());
          go(next);
        }}
        className="h-14 rounded-2xl bg-[#2563EB] text-[17px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(37,99,235,0.8)] hover:bg-[#1D4ED8]"
      >
        Start the demo
      </button>
      <button type="button" onClick={() => scrollToId("pricing")} className="h-12 rounded-2xl border border-white/25 text-[15px] font-semibold text-white hover:bg-white/10">
        Pick a bundle
      </button>
      <p className="m-0 text-[13px] text-[#94A3B8]">Free for {TRIAL_DAYS} days · no card needed</p>
    </div>
  );
}

const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.4-.4-3.5z" />
  </svg>
);

/**
 * Email or Google sign-up, right on the page. The same form signs existing students in.
 * With `offer`, the chosen pass opens in checkout straight after sign-in.
 */
const REF_DAYS = 7;

function SignUpCard({ product, offer, bare = false, onPickBundle }: { product: Product; offer?: OfferId; bare?: boolean; onPickBundle?: () => void }) {
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [friend] = useState(() => !!pendingRef());
  const c = COPY[product];
  const fieldId = offer ? "email-buy" : "email";

  // after the sign-in link or Google: open checkout, or continue to this tool (Exam Rescue routes itself)
  const remember = () => {
    setPendingOffer(offer ?? null);
    setNextRoute(product === "exam-rescue" ? null : c.next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      remember();
      await sendMagicLink(email.trim());
      setSent(true);
    } catch (x) {
      const m = x instanceof Error ? x.message : "";
      setErr(/fetch|network/i.test(m) || !m ? "Couldn't reach the server. Check your connection and try again." : m);
    } finally {
      setBusy(false);
    }
  };

  const google = () => {
    setErr(null);
    remember();
    signInWithGoogle().catch((x) => setErr(String(x?.message ?? x)));
  };

  const card = bare ? "text-[#0F172A]" : "rounded-3xl border border-white/10 bg-white p-5 text-[#0F172A] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] sm:p-6";

  if (sent)
    return (
      <div className={card} role="status">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-[#1D4ED8]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 6 9-6" />
            </svg>
          </span>
          <div>
            <p className="m-0 text-[17px] font-bold">Check your inbox</p>
            <p className="m-0 mt-1 text-[14px] leading-relaxed text-[#475569]">
              We sent a sign-in link to <b className="text-[#0F172A]">{email}</b>. Open it on this device and you'll go straight to{" "}
              {offer ? "checkout" : c.name}.
            </p>
          </div>
        </div>
        <p className="m-0 mt-4 text-[13px] text-[#64748B]">
          Not there? Check spam, or{" "}
          <button type="button" className="font-semibold text-[#1D4ED8] underline" onClick={() => setSent(false)}>
            use a different email
          </button>
          .
        </p>
      </div>
    );

  return (
    <div className={card}>
      {!offer && (
        <>
          {mode === "new" && friend && (
            <p className="m-0 mb-3 inline-flex items-center gap-1.5 self-start rounded-full bg-[#ECFDF5] px-3 py-1 text-[12px] font-bold text-[#047857]">
              🎁 A friend invited you: {REF_DAYS} extra free days
            </p>
          )}
          <p className="m-0 text-[17px] font-bold">{mode === "new" ? `Start your free ${TRIAL_DAYS + (friend ? REF_DAYS : 0)}-day trial` : "Welcome back"}</p>
          <p className="m-0 mt-1 text-[13px] text-[#64748B]">
            {mode === "new" ? "No card, no password. Just your email." : "We'll email you a link to sign in. No password needed."}
          </p>
        </>
      )}

      <form onSubmit={submit} className={`${offer ? "" : "mt-4"} flex flex-col gap-2.5`}>
        <label htmlFor={fieldId} className="sr-only">
          Email
        </label>
        <input
          id={fieldId}
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@school.com"
          className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[16px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-2 focus:outline-[#2563EB]/30"
        />
        <button
          disabled={busy}
          type="submit"
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-[16px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(37,99,235,0.9)] hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {busy ? "Sending…" : offer ? "Continue to checkout" : mode === "new" ? "Start free trial" : "Email me a sign-in link"}
          {!busy && <span aria-hidden="true">→</span>}
        </button>
        {!offer && mode === "new" && onPickBundle && (
          <button type="button" onClick={onPickBundle} className="h-12 rounded-xl border border-[#CBD5E1] bg-white text-[15px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">
            Pick a bundle
          </button>
        )}
      </form>

      {GOOGLE_SIGNIN && (
        <>
          <div className="my-3 flex items-center gap-3 text-xs text-[#94A3B8]">
            <span className="h-px flex-1 bg-[#E2E8F0]" />
            or
            <span className="h-px flex-1 bg-[#E2E8F0]" />
          </div>

          <button type="button" onClick={google} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[15px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">
            <GoogleG />
            Continue with Google
          </button>
        </>
      )}

      {err && (
        <p role="alert" className="m-0 mt-3 text-sm text-[#B91C1C]">
          {err}
        </p>
      )}

      {!offer && (
        <p className="m-0 mt-4 text-center text-[13px] text-[#475569]">
          {mode === "new" ? "Already have an account? " : "New to Clutch Up!? "}
          <button
            type="button"
            className="font-semibold text-[#1D4ED8] underline-offset-2 hover:underline"
            onClick={() => {
              setMode(mode === "new" ? "existing" : "new");
              setErr(null);
            }}
          >
            {mode === "new" ? "Sign in" : "Start a free trial"}
          </button>
        </p>
      )}

      <p className="m-0 mt-4 border-t border-[#F1F5F9] pt-3 text-center text-[12px] leading-relaxed text-[#64748B]">
        {offer ? (
          <>One-time payment. {LEGAL.refundDays}-day money-back guarantee.</>
        ) : (
          <>
            {TRIAL_DAYS} days free, then from <b className="text-[#334155]">{money(PRICES.single)} a year</b>.
            <br />
            Pay once. No subscription.
          </>
        )}
      </p>
      <p className="m-0 mt-2 text-center text-[11px] leading-snug text-[#94A3B8]">
        By continuing you agree to the{" "}
        <a className="text-[#64748B] underline" href="#/legal/terms">
          Terms
        </a>
        {offer ? ", " : " and "}
        <a className="text-[#64748B] underline" href="#/legal/privacy">
          Privacy policy
        </a>
        {offer && (
          <>
            {" "}
            and{" "}
            <a className="text-[#64748B] underline" href="#/legal/refunds">
              Refund policy
            </a>
          </>
        )}
        .
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- pricing

function pairOffer(a: ToolId, b: ToolId): OfferId {
  const s = new Set([a, b]);
  if (s.has("exam-rescue") && s.has("coursework")) return "bundle-er-cw";
  if (s.has("exam-rescue") && s.has("balance")) return "bundle-er-sb";
  return "bundle-cw-sb";
}

function ToolPicker({ chosen, onToggle, label }: { chosen: ToolId[]; onToggle: (t: ToolId) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      {ORDER.map((t) => {
        const on = chosen.includes(t);
        return (
          <button
            key={t}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(t)}
            className={`flex h-10 items-center gap-2.5 rounded-xl border px-3 text-left text-[13px] font-semibold transition ${
              on ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-[#94A3B8] hover:border-white/25 hover:text-white"
            }`}
          >
            <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-transparent" : "border-white/30"}`} style={on ? { background: TOOL_ACCENT[t] } : undefined}>
              {on && <span className="text-[#0B1630]">{Icon.check(10)}</span>}
            </span>
            {TOOL_NAMES[t]}
          </button>
        );
      })}
    </div>
  );
}

function Pricing({ product, onPick }: { product: Product; onPick: (o: OfferId) => void }) {
  const [single, setSingle] = useState<ToolId>(product);
  const other: ToolId = product === "exam-rescue" ? "coursework" : "exam-rescue";
  const [pair, setPair] = useState<ToolId[]>([product, other]);
  const togglePair = (t: ToolId) => {
    if (pair.includes(t)) {
      if (pair.length > 1) setPair(pair.filter((x) => x !== t));
      return;
    }
    setPair(pair.length < 2 ? [...pair, t] : [pair[1], t]);
  };
  const pairId = pair.length === 2 ? pairOffer(pair[0], pair[1]) : null;
  const saveTwo = PRICES.single * 2 - PRICES.two;
  const saveAll = PRICES.single * 3 - PRICES.all;
  const sale = (id: OfferId | null) => !!id && (DEMO_MODE || !!OFFERS[id].url);

  const cardCls = "flex flex-col rounded-3xl border p-6";
  const btn = (primary: boolean) =>
    `mt-6 h-12 rounded-xl text-[15px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
      primary ? "bg-white text-[#0B1630] hover:bg-[#E2E8F0]" : "border border-white/25 text-white hover:bg-white/10"
    }`;
  const fine = `${PASS_MONTHS} months · pay once · ${LEGAL.refundDays}-day money-back`;

  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-3 lg:items-stretch">
      {/* one tool */}
      <div className={`${cardCls} border-white/10 bg-white/[0.04]`}>
        <p className="m-0 text-[15px] font-bold text-[#CBD5E1]">One tool</p>
        <p className="m-0 mt-2 text-[40px] leading-none font-extrabold tracking-tight">{money(PRICES.single)}</p>
        <p className="m-0 mt-2 text-[13px] text-[#94A3B8]">{fine}</p>
        <div className="mt-5 flex-1">
          <ToolPicker label="Choose one tool" chosen={[single]} onToggle={setSingle} />
        </div>
        <button type="button" disabled={!sale(single)} onClick={() => onPick(single)} className={btn(false)}>
          {sale(single) ? `Get ${TOOL_NAMES[single]}` : "Not on sale yet"}
        </button>
      </div>

      {/* any two */}
      <div className={`${cardCls} border-white/10 bg-white/[0.04]`}>
        <div className="flex items-center justify-between gap-2">
          <p className="m-0 text-[15px] font-bold text-[#CBD5E1]">Any two tools</p>
          {saveTwo > 0 && <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#14532D]">Save {money(saveTwo)}</span>}
        </div>
        <p className="m-0 mt-2 text-[40px] leading-none font-extrabold tracking-tight">{money(PRICES.two)}</p>
        <p className="m-0 mt-2 text-[13px] text-[#94A3B8]">{fine}</p>
        <div className="mt-5 flex-1">
          <ToolPicker label="Choose two tools" chosen={pair} onToggle={togglePair} />
          <p className="m-0 mt-2 text-[12px] text-[#94A3B8]">{pair.length === 2 ? "Tap another tool to swap." : "Pick one more."}</p>
        </div>
        <button type="button" disabled={!sale(pairId)} onClick={() => pairId && onPick(pairId)} className={btn(false)}>
          {pairId ? (sale(pairId) ? "Get these two" : "Not on sale yet") : "Pick two tools"}
        </button>
      </div>

      {/* all access */}
      <div className={`${cardCls} relative border-[#60A5FA] bg-gradient-to-b from-[#1E3A8A]/70 to-[#0F1D3D] shadow-[0_30px_60px_-30px_rgba(59,130,246,0.7)]`}>
        <span className="absolute -top-3 left-6 rounded-full bg-[#2563EB] px-3 py-1 text-[11px] font-extrabold tracking-wide text-white uppercase">Best value</span>
        <div className="flex items-center justify-between gap-2">
          <p className="m-0 text-[15px] font-bold text-white">All Access</p>
          {saveAll > 0 && <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#14532D]">Save {money(saveAll)}</span>}
        </div>
        <p className="m-0 mt-2 text-[40px] leading-none font-extrabold tracking-tight">{money(PRICES.all)}</p>
        <p className="m-0 mt-2 text-[13px] text-[#BFDBFE]">{fine}</p>
        <ul className="m-0 mt-5 flex flex-1 list-none flex-col gap-2.5 p-0">
          {ORDER.map((t) => (
            <li key={t} className="flex items-center gap-2.5 text-[14px] font-semibold">
              <span className="flex h-5 w-5 items-center justify-center rounded-full text-[#0B1630]" style={{ background: TOOL_ACCENT[t] }}>
                {Icon.check(11)}
              </span>
              {TOOL_NAMES[t]}
            </li>
          ))}
          <li className="mt-1 text-[13px] text-[#BFDBFE]">They share your time: coursework plans around revision and shifts.</li>
        </ul>
        <button type="button" disabled={!sale("bundle-all")} onClick={() => onPick("bundle-all")} className={btn(true)}>
          {sale("bundle-all") ? "Get All Access" : "Not on sale yet"}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- FAQ

function Faq() {
  const items: { q: string; a: ReactNode }[] = [
    {
      q: "Is it a subscription?",
      a: `No. You pay once and get ${PASS_MONTHS} months of access. Nothing renews and you're never charged again unless you choose to buy another pass.`,
    },
    {
      q: `What happens after the ${TRIAL_DAYS}-day free trial?`,
      a: "Your plans stay saved. To keep using a tool, pick a pass. You don't give a card to start the trial, so nothing is ever charged automatically.",
    },
    {
      q: "Can I get a refund?",
      a: (
        <>
          Yes. If it's not for you, ask within {LEGAL.refundDays} days of buying and you get your money back in full, no reason needed. See the{" "}
          <a className="text-[#93C5FD] underline" href="#/legal/refunds">
            refund policy
          </a>
          .
        </>
      ),
    },
    {
      q: "Does it work on my phone?",
      a: "Yes. It runs in your browser on any phone, tablet or laptop, with nothing to install. Add it to your home screen and it opens like an app. Your plans sync across devices.",
    },
    {
      q: "Do the tools work together?",
      a: "Yes, with one account. Coursework Command plans around your revision, and Student Balance can cap your study hours on days you work, so nothing gets double-booked.",
    },
    {
      q: "Is my data private?",
      a: (
        <>
          Your data is stored in the EU and never sold. We don't use ad trackers. Read the{" "}
          <a className="text-[#93C5FD] underline" href="#/legal/privacy">
            privacy policy
          </a>
          .
        </>
      ),
    },
  ];
  return (
    <div className="mt-8 grid gap-3 md:grid-cols-2 md:items-start">
      {items.map((it) => (
        <details key={it.q} className="group rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 open:bg-white/[0.07]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
            {it.q}
            <span aria-hidden="true" className="text-[20px] leading-none text-[#93C5FD] transition group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="m-0 mt-3 text-[14px] leading-relaxed text-[#B8C4D9]">{it.a}</p>
        </details>
      ))}
    </div>
  );
}
