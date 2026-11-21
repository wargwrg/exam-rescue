// Shared study time between Exam Rescue and Coursework Command.
//
// The student has one set of study hours (Exam Rescue's). Each day is split like this:
//  1. Coursework first uses only time that required revision doesn't need (spare "buffer" time).
//  2. If that leaves coursework unable to meet a deadline, coursework may use up to
//     `crunchShare` of each day's hours (default 50%), because coursework deadlines are fixed dates.
//  3. Exam Rescue then re-plans its revision into the hours coursework isn't using.
// No hour is ever booked twice. When revision loses time, Exam Rescue shows its usual
// "won't fit" warning, so nothing changes without the student seeing it.
import type { AppData, ISODate } from "../types";
import { computePlan, type Plan } from "../engine";
import { weekdayMon0 } from "../dates";
import { computeCwPlan, type CwPlan, type SharedTime } from "./engine";
import type { CwData } from "./types";

export function sharedFromExamRescue(er: AppData, plan: Plan, crunchShare = 0): SharedTime {
  const L = plan.sessionLen;
  const days = new Map(plan.days.map((d) => [d.date, d]));
  const revision = new Map<ISODate, number>();
  for (const s of plan.sessions) if (s.kind !== "buffer") revision.set(s.date, (revision.get(s.date) ?? 0) + L);
  return {
    available(date) {
      const d = days.get(date);
      if (d) return d.capacity; // already 0 on exam days, and reduced by revision logged today
      if (date < plan.today) return 0;
      return rawHours(er, date);
    },
    revision(date) {
      return revision.get(date) ?? 0;
    },
    minShare: crunchShare,
  };
}

function rawHours(er: AppData, date: ISODate) {
  const v = date in er.exceptions ? er.exceptions[date] : er.weekly[weekdayMon0(date)];
  return Number(v) > 0 ? Number(v) : 0;
}

export interface SharedPlans {
  cwPlan: CwPlan;
  examPlan: Plan;
  /** True when coursework had to take time that revision wanted. */
  crunch: boolean;
}

/** Plans coursework around revision, then re-plans revision around the coursework. */
export function planTogether(er: AppData, cw: CwData, today: ISODate, nowMinutes: number, basePlan?: Plan): SharedPlans {
  const base = basePlan ?? computePlan(er, today);
  let cwPlan = computeCwPlan(cw, today, { nowMinutes, shared: sharedFromExamRescue(er, base, 0) });
  let crunch = false;
  const share = Math.max(0, Math.min(0.9, cw.prefs.crunchShare ?? 0.5));
  if (cwPlan.totals.deficit > 0 && share > 0) {
    const second = computeCwPlan(cw, today, { nowMinutes, shared: sharedFromExamRescue(er, base, share) });
    if (second.totals.deficit < cwPlan.totals.deficit) {
      cwPlan = second;
      crunch = true;
    }
  }
  return { cwPlan, examPlan: examPlanWithCoursework(er, today, cwPlan, base, cw), crunch };
}

/** Exam Rescue's plan, re-planned into the hours coursework isn't using. */
export function examPlanWithCoursework(er: AppData, today: ISODate, cwPlan: CwPlan, base: Plan, cw?: CwData): Plan {
  const byDate = new Map<ISODate, number>();
  for (const s of cwPlan.sessions) byDate.set(s.date, (byDate.get(s.date) ?? 0) + s.hours);
  const cwLoggedToday = cw ? cw.logs.filter((l) => l.date === today).reduce((a, l) => a + (Number(l.hours) || 0), 0) : 0;
  if (cwLoggedToday > 0) byDate.set(today, (byDate.get(today) ?? 0) + 0); // make sure today is adjusted
  const lastDay = base.days.length ? base.days[base.days.length - 1].date : null;
  if (!lastDay) return base;
  const relevant = [...byDate.keys()].filter((d) => d <= lastDay);
  if (!relevant.length && cwLoggedToday <= 0) return base;

  const exceptions = { ...er.exceptions };
  for (const d of relevant) {
    const used = (byDate.get(d) ?? 0) + (d === today ? cwLoggedToday : 0);
    exceptions[d] = Math.max(0, rawHours(er, d) - used);
  }
  if (cwLoggedToday > 0 && !relevant.includes(today)) exceptions[today] = Math.max(0, rawHours(er, today) - cwLoggedToday);
  const plan = computePlan({ ...er, exceptions }, today);
  const days = plan.days.map((d) => (byDate.get(d.date) ? { ...d, coursework: Math.round(byDate.get(d.date)! * 100) / 100 } : d));
  const cwTotal = days.reduce((a, d) => a + (d.coursework ?? 0), 0);
  return { ...plan, days, totals: { ...plan.totals, coursework: Math.round(cwTotal * 100) / 100 } };
}
