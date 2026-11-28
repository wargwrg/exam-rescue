import type { ReactNode } from "react";
import { Icon } from "./ui";
import { AppShell } from "./AppShell";
import { useStore } from "../lib/store";

const TABS = [
  { key: "today", path: "today", label: "Today", icon: Icon.today },
  { key: "plan", path: "plan", label: "Plan", icon: Icon.plan },
  { key: "topics", path: "topics", label: "Topics", icon: Icon.topics },
  { key: "progress", path: "progress", label: "Progress", icon: Icon.progress },
] as const;
const SIDEBAR = [...TABS, { key: "settings", path: "settings", label: "Settings", icon: Icon.gear }] as const;

export function Shell({ active, children }: { active: string; children: ReactNode }) {
  const { access } = useStore();
  const trial =
    access?.kind === "trial"
      ? { text: `Free trial · ${access.daysLeft > 1 ? `${access.daysLeft} days left` : `${access.hoursLeft}h left`}`, href: "#/unlock", cta: "Unlock" }
      : null;
  return (
    <AppShell tool="exam-rescue" name="Exam Rescue" sidebar={SIDEBAR} tabs={TABS} active={active} trial={trial}>
      {children}
    </AppShell>
  );
}
