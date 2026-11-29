// First-run guide: three quick tips the first time a student opens each tool. Dismissed for good after "Got it".
import { useState } from "react";
import { Card } from "./ui";

export type TipTool = "er" | "cw" | "sb";

const TIPS: Record<TipTool, { title: string; body: string }[]> = {
  er: [
    { title: "Your sessions, picked for you", body: "Weakest topics and nearest exams come first. Tap the circle on a session when you've done it." },
    { title: "Missed a day? No stress", body: "Tap “I can't study today” and the whole plan reshuffles around it. Nothing gets dropped." },
    { title: "Rate your topics as you go", body: "In Topics, update how confident you feel. Weak topics automatically get more time." },
  ],
  cw: [
    { title: "Add every assignment", body: "Give it a due date and a rough number of hours. Coursework Command splits it into daily chunks for you." },
    { title: "Log time as you work", body: "Logging keeps your plan honest and warns you early if a deadline is getting tight." },
    { title: "Works with Exam Rescue", body: "Turn on sharing in Settings and your coursework plans around your revision, so you never double-book." },
  ],
  sb: [
    { title: "Add your shifts", body: "Your work hours show what you'll earn and keep enough time free for studying." },
    { title: "Log what you spend", body: "Add expenses as they happen and your budget shows what's left this month." },
    { title: "Set a savings goal", body: "See when you'll reach it at your current pace, and try “what if” scenarios before taking more shifts." },
  ],
};

const key = (t: TipTool) => `clutchup.tips.${t}`;
function seen(t: TipTool) {
  try {
    return localStorage.getItem(key(t)) === "done";
  } catch {
    return true;
  }
}

export function FirstRunTips({ tool }: { tool: TipTool }) {
  const [open, setOpen] = useState(() => !seen(tool));
  const [i, setI] = useState(0);
  if (!open) return null;
  const tips = TIPS[tool];
  const tip = tips[i];
  const last = i === tips.length - 1;
  const close = () => {
    try {
      localStorage.setItem(key(tool), "done");
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  return (
    <Card className="tip-card p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--tx-475569)]">
          Quick tip {i + 1} of {tips.length}
        </span>
        <button type="button" onClick={close} className="text-[13px] text-[var(--tx-475569)] underline-offset-2 hover:underline">
          Skip
        </button>
      </div>
      <div key={i} className="tip-body flex flex-col gap-1">
        <h2 className="m-0 text-[19px] font-semibold">{tip.title}</h2>
        <p className="m-0 text-[15px] leading-snug text-[var(--tx-334155)]">{tip.body}</p>
      </div>
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex gap-1.5" aria-hidden="true">
          {tips.map((_, n) => (
            <span key={n} className={`h-1.5 rounded-full transition-all duration-300 ${n === i ? "w-5 bg-white" : "w-1.5 bg-white/35"}`} />
          ))}
        </div>
        <div className="flex gap-2">
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} className="glass-btn h-10 px-4 rounded-full text-sm font-medium text-white">
              Back
            </button>
          )}
          <button type="button" onClick={() => (last ? close() : setI(i + 1))} className="h-10 px-5 rounded-full bg-[var(--bg-2563EB)] text-white text-sm font-semibold">
            {last ? "Got it" : "Next"}
          </button>
        </div>
      </div>
    </Card>
  );
}
