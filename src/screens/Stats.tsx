// Owner-only numbers for Clutch Up!: sign-ups, trials, paying students, referrals.
// Only julianjborg10@gmail.com can open it (the database refuses everyone else too).
import { useEffect, useState } from "react";
import { ownerStats } from "../lib/backend";
import { Card, Logo } from "../components/ui";
import { Sparkline } from "../components/fx";

type Stats = {
  accounts: number;
  accounts_7d: number;
  accounts_30d: number;
  paid_exam_rescue: number;
  trials_coursework: number;
  paid_coursework: number;
  trials_balance: number;
  paid_balance: number;
  paying_students: number;
  referrals: number;
  trial_emails_sent: number;
  opted_out: number;
  daily_signups: { day: string; n: number }[];
};

function Tile({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <Card className="p-4 flex flex-col gap-1">
      <span className="text-xs text-[var(--tx-475569)]">{label}</span>
      <span className="text-[30px] leading-none font-medium tracking-tight">{value}</span>
      {sub && <span className="text-xs text-[var(--tx-475569)]">{sub}</span>}
    </Card>
  );
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

export function Stats() {
  const [s, setS] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    ownerStats().then((r) => (r ? setS(r as unknown as Stats) : setFailed(true)));
  }, []);

  const days: number[] = [];
  if (s) {
    const map = new Map(s.daily_signups.map((d) => [d.day, d.n]));
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      days.push(map.get(d) ?? 0);
    }
  }

  return (
    <div className="tool-hub app-bg relative min-h-screen">
      <div aria-hidden="true" className="app-glow" />
      <main className="relative z-[1] max-w-[920px] mx-auto px-5 lg:px-8 py-8 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <span className="logo-light">
            <Logo dark={false} size={17} subtitle={false} />
          </span>
          <span className="logo-dark">
            <Logo size={17} subtitle={false} />
          </span>
          <a href="#/hub" className="glass-btn h-9 px-4 rounded-full text-sm text-white no-underline flex items-center">
            Back
          </a>
        </div>
        <div>
          <h1 className="m-0 text-[36px] font-medium tracking-[-0.025em]">Stats</h1>
          <p className="m-0 mt-1 text-sm text-[var(--tx-475569)]">Only you can see this. Visitor numbers are in Vercel → Analytics.</p>
        </div>

        {failed && <Card className="p-4 text-sm">Couldn't load stats.</Card>}
        {!s && !failed && <Card className="p-4 text-sm">Loading…</Card>}
        {s && (
          <>
            <Card className="hero p-5 flex flex-col gap-3">
              <span className="text-sm text-white/80">New accounts, last 30 days</span>
              <span className="text-[44px] leading-none font-light">{s.accounts_30d}</span>
              <Sparkline values={days} />
              <span className="text-xs text-white/70">{s.accounts_7d} in the last 7 days · {s.accounts} all time</span>
            </Card>

            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Tile label="Paying students" value={s.paying_students} sub={`${pct(s.paying_students, s.accounts)} of all accounts`} />
              <Tile label="Exam Rescue passes" value={s.paid_exam_rescue} sub={`${s.accounts} trials started`} />
              <Tile label="Coursework passes" value={s.paid_coursework} sub={`${s.trials_coursework} trials started`} />
              <Tile label="Balance passes" value={s.paid_balance} sub={`${s.trials_balance} trials started`} />
              <Tile label="Joined via a friend" value={s.referrals} />
              <Tile label="Trial emails sent" value={s.trial_emails_sent} />
              <Tile label="Unsubscribed" value={s.opted_out} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
