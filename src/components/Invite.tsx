// "Invite friends": give a friend 7 extra free days, get 7 days yourself (for up to 5 friends).
import { useEffect, useState } from "react";
import { DEMO_MODE, myReferral, takeReferralWelcome, type MyReferral } from "../lib/backend";
import { Card } from "./ui";

function GiftIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}

export function InviteFriends() {
  const [ref, setRef] = useState<MyReferral | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (DEMO_MODE) return;
    let live = true;
    myReferral().then((r) => live && setRef(r));
    return () => {
      live = false;
    };
  }, []);

  if (DEMO_MODE || !ref) return null;
  const left = Math.max(0, ref.max - ref.rewarded);
  const message = `I'm using Clutch Up! to sort revision, coursework and money. Use my link and you get ${ref.days} extra free days: ${ref.link}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ref.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Clutch Up!", text: message });
        return;
      } catch {
        /* cancelled */
      }
    }
    copy();
  };

  return (
    <Card className="p-5 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="glass-circle flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white">
          <GiftIcon />
        </span>
        <div className="flex flex-col gap-1 min-w-0">
          <h2 className="m-0 text-[17px] font-bold">Give {ref.days} days, get {ref.days} days</h2>
          <p className="m-0 text-sm text-[var(--tx-475569)] leading-snug">
            {left > 0
              ? `Share your link. Each friend who joins gets ${ref.days} extra free days, and you get ${ref.days} more days on every tool.`
              : `Thanks for spreading the word! You've earned the most bonus days. Friends still get ${ref.days} extra days with your link.`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <code className="glass-tag flex-1 min-w-[200px] truncate rounded-full px-4 py-2.5 text-[13px] font-mono" aria-label="Your invite link">
          {ref.link.replace("https://", "")}
        </code>
        <button type="button" onClick={copy} className="glass-btn h-10 px-4 rounded-full text-sm font-semibold text-white">
          {copied ? "Copied ✓" : "Copy link"}
        </button>
        <button type="button" onClick={share} className="h-10 px-5 rounded-full bg-[var(--bg-2563EB)] text-white text-sm font-semibold">
          Share
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: ref.max }, (_, i) => (
            <span key={i} className={`h-2 w-6 rounded-full ${i < ref.rewarded ? "bg-white shadow-[0_0_8px_rgba(255,255,255,0.7)]" : "bg-white/20"}`} />
          ))}
        </div>
        <span className="text-xs text-[var(--tx-475569)]">
          {ref.rewarded} of {ref.max} friends · {ref.rewarded * ref.days} bonus days earned
        </span>
      </div>
    </Card>
  );
}

/** One-time "welcome" for someone who joined with a friend's link. */
export function ReferralWelcome({ days = 7 }: { days?: number }) {
  const [show, setShow] = useState(() => takeReferralWelcome());
  if (!show) return null;
  return (
    <Card className="p-4 flex items-center gap-3">
      <span aria-hidden="true" className="glass-circle flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white">
        <GiftIcon size={20} />
      </span>
      <p className="m-0 flex-1 text-sm">
        <b>A friend gave you {days} extra free days.</b> They're already added to every tool.
      </p>
      <button type="button" onClick={() => setShow(false)} aria-label="Dismiss" className="glass-btn h-8 w-8 rounded-full text-white">
        ×
      </button>
    </Card>
  );
}
