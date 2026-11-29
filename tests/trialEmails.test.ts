import { describe, expect, it } from "vitest";
import { buildEmail, dueEmails, unsubscribeToken, type TrialRow } from "../api/trial-emails";

const H = 3600000;
const D = 24 * H;
const now = Date.parse("2026-12-10T09:00:00Z");
const started = (msAgo: number) => new Date(now - msAgo).toISOString();
const row = (o: Partial<TrialRow>): TrialRow => ({ userId: "u1", tool: "coursework", trialStartedAt: started(0), paidUntil: null, bonusDays: 0, ...o });

describe("trial emails", () => {
  it("sends 'ending' when under a day is left", () => {
    const due = dueEmails([row({ trialStartedAt: started(3 * D - 20 * H) })], now, new Set());
    expect(due.get("u1")).toEqual([{ kind: "trial_ending", tools: ["coursework"] }]);
  });
  it("sends nothing while more than a day is left", () => {
    expect(dueEmails([row({ trialStartedAt: started(1 * D) })], now, new Set()).size).toBe(0);
  });
  it("sends 'ended' after the trial ends, but not for old trials", () => {
    expect(dueEmails([row({ trialStartedAt: started(3 * D + 5 * H) })], now, new Set()).get("u1")?.[0].kind).toBe("trial_ended");
    expect(dueEmails([row({ trialStartedAt: started(10 * D) })], now, new Set()).size).toBe(0);
  });
  it("respects referral bonus days", () => {
    // 3 + 7 days: after 5 days nothing is due yet
    expect(dueEmails([row({ trialStartedAt: started(5 * D), bonusDays: 7 })], now, new Set()).size).toBe(0);
    expect(dueEmails([row({ trialStartedAt: started(10 * D - 2 * H), bonusDays: 7 })], now, new Set()).get("u1")?.[0].kind).toBe("trial_ending");
  });
  it("skips paid students and emails already sent", () => {
    const paid = row({ trialStartedAt: started(3 * D - 20 * H), paidUntil: new Date(now + 300 * D).toISOString() });
    expect(dueEmails([paid], now, new Set()).size).toBe(0);
    const r = row({ trialStartedAt: started(3 * D - 20 * H) });
    expect(dueEmails([r], now, new Set(["u1|trial_ending|coursework"])).size).toBe(0);
  });
  it("groups several tools into one email", () => {
    const due = dueEmails(
      [row({ trialStartedAt: started(3 * D - 10 * H) }), row({ tool: "balance", trialStartedAt: started(3 * D - 12 * H) })],
      now,
      new Set(),
    );
    expect(due.get("u1")).toEqual([{ kind: "trial_ending", tools: ["coursework", "balance"] }]);
    const e = buildEmail("trial_ending", ["coursework", "balance"], "https://x/unsub");
    expect(e.subject).toBe("Your Coursework Command and Student Balance trial ends tomorrow");
    expect(e.html).toContain("#/hub");
  });
  it("links one tool straight to its unlock page and includes unsubscribe + promo", () => {
    const e = buildEmail("trial_ended", ["exam-rescue"], "https://x/unsub", { code: "CLUTCH10", text: "10% off." });
    expect(e.subject).toBe("Your Exam Rescue trial has ended");
    expect(e.html).toContain("https://www.clutchup.org/#/unlock");
    expect(e.html).toContain("https://x/unsub");
    expect(e.html).toContain("CLUTCH10");
    expect(buildEmail("trial_ending", ["exam-rescue"], "u", { code: "CLUTCH10", text: "x" }).html).not.toContain("CLUTCH10");
  });
  it("makes stable, user-specific unsubscribe tokens", () => {
    expect(unsubscribeToken("a", "s")).toBe(unsubscribeToken("a", "s"));
    expect(unsubscribeToken("a", "s")).not.toBe(unsubscribeToken("b", "s"));
  });
});
