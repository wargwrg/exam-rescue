// Sign-up / sign-in screen for every Clutch Up! tool.
// Mobile first: pitch, sign-up form, then a live-looking preview of the tool.
// On wide screens the pitch and form sit on the left and the preview on the right.
import { useState, type ReactNode } from "react";
import { DEMO_MODE, TRIAL_DAYS, sendMagicLink, setNextRoute, signInWithGoogle, startLocalTrial } from "../lib/backend";
import { PRICES, money } from "../lib/pricing";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { Icon, Logo } from "../components/ui";
import { LegalLinks } from "./Legal";

type Product = "exam-rescue" | "coursework" | "balance";

const COPY: Record<
  Product,
  { name: string; short: string; tag: string; href: string; accent: string; soft: string; title: ReactNode; body: string; points: { t: string; d: string }[]; next: string }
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
    next: "sb",
  },
};

const ORDER: Product[] = ["exam-rescue", "coursework", "balance"];

export function Welcome({ product = "exam-rescue" }: { product?: Product }) {
  const c = COPY[product];
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0B1630] text-white">
      {/* background: soft glows in the tool's colour and a faint grid */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full blur-3xl opacity-60" style={{ background: c.soft }} />
        <div className="absolute -bottom-48 -right-32 h-[560px] w-[560px] rounded-full blur-3xl opacity-50" style={{ background: "rgba(37,99,235,0.22)" }} />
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

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1120px] flex-col px-5 sm:px-8">
        <header className="flex flex-col gap-4 pt-6 pb-2 sm:flex-row sm:items-center sm:justify-between">
          <a href="#/" aria-label="Clutch Up! home">
            <Logo size={18} subtitle={false} />
          </a>
          <ToolTabs active={product} />
        </header>

        <main className="flex-1 grid gap-10 pt-8 pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:pt-12">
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

            <div className="mt-7 max-w-[460px]">{DEMO_MODE ? <DemoStart next={c.next} /> : <SignUpCard product={product} />}</div>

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

          <section aria-label={`What ${c.name} looks like`} className="relative">
            <Preview product={product} />
          </section>
        </main>

        <footer className="flex flex-col items-center gap-3 border-t border-white/10 py-6 text-center">
          <p className="m-0 text-xs text-[#94A3B8]">
            {DEMO_MODE ? "Demo mode: your data is saved in this browser only." : "One Clutch Up! account for all three tools · Made in Malta"}
          </p>
          <LegalLinks dark />
        </footer>
      </div>
    </div>
  );
}

/** Switch between the three tools' sign-up pages. */
function ToolTabs({ active }: { active: Product }) {
  return (
    <nav aria-label="Clutch Up! tools" className="flex w-full justify-between rounded-full sm:w-auto sm:justify-start border border-white/10 bg-white/5 p-1 backdrop-blur">
      {ORDER.map((id) => {
        const t = COPY[id];
        const on = id === active;
        return (
          <a
            key={id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 sm:flex-none text-xs font-semibold no-underline transition sm:px-3.5 sm:text-[13px] ${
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

/** Email or Google sign-up, right on the page. The same form signs existing students in. */
function SignUpCard({ product }: { product: Product }) {
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const c = COPY[product];

  // after the sign-in link or Google, continue to this tool (Exam Rescue routes itself)
  const remember = () => setNextRoute(product === "exam-rescue" ? null : c.next);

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

  const card = "rounded-3xl border border-white/10 bg-white p-5 text-[#0F172A] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] sm:p-6";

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
              We sent a sign-in link to <b className="text-[#0F172A]">{email}</b>. Open it on this device and you'll go straight to {c.name}.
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
      <p className="m-0 text-[17px] font-bold">{mode === "new" ? `Start your free ${TRIAL_DAYS}-day trial` : "Welcome back"}</p>
      <p className="m-0 mt-1 text-[13px] text-[#64748B]">
        {mode === "new" ? "No card, no password. Just your email." : "We'll email you a link to sign in. No password needed."}
      </p>

      <form onSubmit={submit} className="mt-4 flex flex-col gap-2.5">
        <label htmlFor="email" className="sr-only">
          Email
        </label>
        <input
          id="email"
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
          {busy ? "Sending…" : mode === "new" ? "Start free trial" : "Email me a sign-in link"}
          {!busy && <span aria-hidden="true">→</span>}
        </button>
      </form>

      <div className="my-3 flex items-center gap-3 text-xs text-[#94A3B8]">
        <span className="h-px flex-1 bg-[#E2E8F0]" />
        or
        <span className="h-px flex-1 bg-[#E2E8F0]" />
      </div>

      <button type="button" onClick={google} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[15px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">
        <GoogleG />
        Continue with Google
      </button>

      {err && (
        <p role="alert" className="m-0 mt-3 text-sm text-[#B91C1C]">
          {err}
        </p>
      )}

      <p className="m-0 mt-4 text-center text-[13px] text-[#475569]">
        {mode === "new" ? "Already have an account? " : "New to Clutch Up!? "}
        <button type="button" className="font-semibold text-[#1D4ED8] underline-offset-2 hover:underline" onClick={() => { setMode(mode === "new" ? "existing" : "new"); setErr(null); }}>
          {mode === "new" ? "Sign in" : "Start a free trial"}
        </button>
      </p>

      <p className="m-0 mt-4 border-t border-[#F1F5F9] pt-3 text-center text-[12px] leading-relaxed text-[#64748B]">
        {TRIAL_DAYS} days free, then from <b className="text-[#334155]">{money(PRICES.single)} a year</b>.
        <br />
        Pay once. No subscription.
      </p>
      <p className="m-0 mt-2 text-center text-[11px] leading-snug text-[#94A3B8]">
        By continuing you agree to the{" "}
        <a className="text-[#64748B] underline" href="#/legal/terms">
          Terms
        </a>{" "}
        and{" "}
        <a className="text-[#64748B] underline" href="#/legal/privacy">
          Privacy policy
        </a>
        .
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- tool previews (illustrations, not real data)

function Frame({ title, sub, children, accent }: { title: string; sub: string; children: ReactNode; accent: string }) {
  return (
    <div className="relative mx-auto w-full max-w-[460px]">
      <div aria-hidden="true" className="absolute -inset-6 rounded-[40px] blur-2xl opacity-40" style={{ background: accent }} />
      <div aria-hidden="true" className="relative rounded-[28px] border border-white/10 bg-[#0F1D3D]/80 p-2 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)] backdrop-blur">
        <div className="rounded-[22px] bg-[#F8FAFC] p-4 text-[#0F172A] sm:p-5">
          <div className="flex items-baseline justify-between">
            <p className="m-0 text-[15px] font-extrabold">{title}</p>
            <p className="m-0 text-[11px] font-semibold text-[#64748B]">{sub}</p>
          </div>
          <div className="mt-3 flex flex-col gap-2">{children}</div>
        </div>
      </div>
    </div>
  );
}

const Chip = ({ children, tone }: { children: ReactNode; tone: "red" | "amber" | "green" | "blue" | "grey" }) => {
  const t = {
    red: "bg-[#FEE2E2] text-[#991B1B]",
    amber: "bg-[#FEF3C7] text-[#92400E]",
    green: "bg-[#DCFCE7] text-[#166534]",
    blue: "bg-[#DBEAFE] text-[#1E40AF]",
    grey: "bg-[#E2E8F0] text-[#334155]",
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${t}`}>{children}</span>;
};

const Bar = ({ pct, color }: { pct: number; color: string }) => (
  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
  </div>
);

function Row({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3">{children}</div>;
}

function Preview({ product }: { product: Product }) {
  if (product === "coursework")
    return (
      <Frame title="Coursework" sub="3 active · 1 due this week" accent="rgba(245,158,11,0.35)">
        {[
          { n: "History essay", due: "Due in 6 days", steps: "3 of 5 steps", pct: 60, chip: <Chip tone="green">On track</Chip> },
          { n: "Physics lab report", due: "Due Friday", steps: "1 of 4 steps", pct: 25, chip: <Chip tone="amber">Getting tight</Chip> },
          { n: "Art portfolio", due: "Due in 3 weeks", steps: "2 of 8 steps", pct: 25, chip: <Chip tone="grey">Medium</Chip> },
        ].map((a) => (
          <Row key={a.n}>
            <div className="flex items-center justify-between gap-2">
              <p className="m-0 text-[13px] font-bold">{a.n}</p>
              {a.chip}
            </div>
            <p className="m-0 mt-0.5 text-[11px] text-[#64748B]">
              {a.due} · {a.steps}
            </p>
            <div className="mt-2">
              <Bar pct={a.pct} color="#F59E0B" />
            </div>
          </Row>
        ))}
        <div className="rounded-2xl bg-[#FFFBEB] px-3.5 py-2.5 text-[11px] font-semibold text-[#92400E]">Next up: 45 min · Lab report: write up results</div>
      </Frame>
    );

  if (product === "balance")
    return (
      <Frame title="This week" sub="Mon – Sun" accent="rgba(34,197,94,0.35)">
        <Row>
          <div className="flex items-center justify-between">
            <p className="m-0 text-[11px] font-semibold text-[#64748B]">Pay this week</p>
            <Chip tone="green">Balanced</Chip>
          </div>
          <p className="m-0 mt-1 text-[26px] font-extrabold tracking-tight">€162.40</p>
          <p className="m-0 text-[11px] text-[#64748B]">3 shifts · 18h worked · night rate included</p>
        </Row>
        <Row>
          <p className="m-0 text-[11px] font-semibold text-[#64748B]">Your waking hours</p>
          <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full">
            <span style={{ width: "22%", background: "#22C55E" }} />
            <span style={{ width: "30%", background: "#3B82F6" }} />
            <span style={{ width: "18%", background: "#A855F7" }} />
            <span style={{ width: "30%", background: "#E2E8F0" }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-[#475569]">
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#22C55E]" />Work 18h</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#3B82F6]" />Classes 24h</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#A855F7]" />Study 14h</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#CBD5E1]" />Free</span>
          </div>
        </Row>
        <Row>
          <div className="flex items-center justify-between">
            <p className="m-0 text-[13px] font-bold">Driving lessons fund</p>
            <p className="m-0 text-[11px] font-semibold text-[#64748B]">€340 / €500</p>
          </div>
          <div className="mt-2">
            <Bar pct={68} color="#22C55E" />
          </div>
        </Row>
      </Frame>
    );

  return (
    <Frame title="Today" sub="3 sessions · 1h 50m" accent="rgba(59,130,246,0.35)">
      {[
        { s: "Chemistry", t: "Organic reactions", m: "45 min", chip: <Chip tone="red">Exam in 9 days</Chip>, c: "#EF4444", done: true },
        { s: "Maths", t: "Integration by parts", m: "40 min", chip: <Chip tone="amber">Weak topic</Chip>, c: "#F59E0B", done: false },
        { s: "English", t: "Past paper: section B", m: "25 min", chip: <Chip tone="blue">Practice</Chip>, c: "#3B82F6", done: false },
      ].map((x) => (
        <Row key={x.s}>
          <div className="flex items-center gap-3">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${x.done ? "border-transparent text-white" : "border-[#CBD5E1]"}`}
              style={x.done ? { background: "#22C55E" } : undefined}
            >
              {x.done && Icon.check(12)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className={`m-0 text-[13px] font-bold ${x.done ? "text-[#94A3B8] line-through" : ""}`}>{x.s}</p>
                {x.chip}
              </div>
              <p className="m-0 mt-0.5 text-[11px] text-[#64748B]">
                {x.t} · {x.m}
              </p>
            </div>
          </div>
        </Row>
      ))}
      <Row>
        <div className="flex items-center justify-between">
          <p className="m-0 text-[11px] font-semibold text-[#64748B]">Ready for exams</p>
          <p className="m-0 text-[11px] font-bold text-[#1D4ED8]">64%</p>
        </div>
        <div className="mt-2">
          <Bar pct={64} color="#3B82F6" />
        </div>
      </Row>
    </Frame>
  );
}
