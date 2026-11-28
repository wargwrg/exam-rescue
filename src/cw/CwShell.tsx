import type { ReactNode } from "react";
import { useStore } from "../lib/store";
import { Icon } from "../components/ui";
import { AppShell } from "../components/AppShell";

const TABS = [
  { key: "dashboard", path: "cc", label: "Dashboard", icon: Icon.dashboard },
  { key: "assignments", path: "cc/assignments", label: "Assignments", icon: Icon.topics },
  { key: "calendar", path: "cc/calendar", label: "Calendar", icon: Icon.plan },
  { key: "settings", path: "cc/settings", label: "Settings", icon: Icon.gear },
] as const;

export function CwShell({ active, children }: { active: string; children: ReactNode }) {
  const { cwAccess } = useStore();
  const trial =
    cwAccess.kind === "trial"
      ? { text: `Free trial · ${cwAccess.daysLeft > 1 ? `${cwAccess.daysLeft} days left` : `${cwAccess.hoursLeft}h left`}`, href: "#/cc/unlock", cta: "Unlock" }
      : null;
  return (
    <AppShell tool="coursework" name="Coursework Command" sidebar={TABS} tabs={TABS} active={active} trial={trial}>
      {children}
    </AppShell>
  );
}
