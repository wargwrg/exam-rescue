import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  accessOf,
  flushAll,
  getAccount,
  onAuthChange,
  productAccess,
  saveCw,
  saveData,
  saveSb,
  startProductTrial,
  type Access,
  type Account,
  type NewProduct,
  type ProductAccess,
} from "./backend";
import { computePlan, type Plan } from "./engine";
import { addDays, todayISO, weekdayMon0 } from "./dates";
import { emptyData, type AppData, type ISODate } from "./types";
import { computeCwPlan, type CwPlan } from "./cw/engine";
import { planTogether } from "./cw/shared";
import { emptyCw, normalizeCw, type CwData } from "./cw/types";
import { emptySb, normalizeSb, type SbData } from "./sb/types";
import { studyLimits, type StudySource } from "./sb/engine";
import type { ToolId } from "./pricing";

interface Store {
  loading: boolean;
  error: string | null;
  account: Account | null;
  setAccount: (a: Account | null) => void;
  // Exam Rescue
  access: Access | null;
  data: AppData;
  update: (fn: (d: AppData) => AppData | void) => void;
  replaceData: (d: AppData) => void;
  /** Exam Rescue plan, planned together with coursework and around shifts where those are switched on. */
  plan: Plan;
  // Coursework Command
  cw: CwData;
  updateCw: (fn: (d: CwData) => CwData | void) => void;
  cwPlan: CwPlan;
  cwAccess: ProductAccess;
  sharing: boolean;
  crunch: boolean;
  // Student Balance
  sb: SbData;
  updateSb: (fn: (d: SbData) => SbData | void) => void;
  sbAccess: ProductAccess;
  /** Planned study per date from Exam Rescue and Coursework Command (only for tools the student can use). */
  studySource: StudySource;
  /** Dates where shifts/classes lowered the study hours Exam Rescue / Coursework Command can plan. */
  studyLimitedDays: ISODate[];
  // platform
  startTrial: (product: NewProduct) => Promise<void>;
  startCourseworkTrial: () => Promise<void>;
  /** Tools the student has paid for (for bundle offers). */
  ownedTools: ToolId[];
  today: string;
  nowMinutes: number;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

const nowMins = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const usable = (a: ProductAccess | Access | null) => !!a && (a.kind === "trial" || a.kind === "paid");
const SYNC_DAYS = 120;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccountState] = useState<Account | null>(null);
  const [data, setData] = useState<AppData>(emptyData());
  const [cw, setCw] = useState<CwData>(emptyCw());
  const [sb, setSb] = useState<SbData>(emptySb());
  const [today, setToday] = useState(todayISO());
  const [nowMinutes, setNowMinutes] = useState(nowMins());
  const accountRef = useRef<Account | null>(null);

  const applyAccount = useCallback((a: Account | null) => {
    accountRef.current = a;
    setAccountState(a);
    setData(a?.data ? migrate(a.data) : emptyData());
    setCw(a?.cw ? normalizeCw(a.cw) : emptyCw());
    setSb(a?.sb ? normalizeSb(a.sb) : emptySb());
  }, []);

  const refresh = useCallback(async () => {
    try {
      const a = await getAccount();
      applyAccount(a);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your data.");
    } finally {
      setLoading(false);
    }
  }, [applyAccount]);

  useEffect(() => {
    refresh();
    const off = onAuthChange(() => refresh());
    // roll the plans over at midnight / when the tab wakes up
    const t = setInterval(() => {
      setToday(todayISO());
      setNowMinutes(nowMins());
    }, 60000);
    // save anything pending when the tab is hidden or closed
    const hide = () => {
      if (document.visibilityState === "hidden") flushAll();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    return () => {
      off();
      clearInterval(t);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
    };
  }, [refresh]);

  const update = useCallback((fn: (d: AppData) => AppData | void) => {
    setData((prev) => {
      const draft: AppData = structuredClone(prev);
      const out = fn(draft) ?? draft;
      if (accountRef.current) saveData(accountRef.current, out);
      return out;
    });
  }, []);

  const replaceData = useCallback((d: AppData) => {
    setData(d);
    if (accountRef.current) saveData(accountRef.current, d);
  }, []);

  const updateCw = useCallback((fn: (d: CwData) => CwData | void) => {
    setCw((prev) => {
      const draft: CwData = structuredClone(prev);
      const out = fn(draft) ?? draft;
      if (accountRef.current) saveCw(accountRef.current, out);
      return out;
    });
  }, []);

  const updateSb = useCallback((fn: (d: SbData) => SbData | void) => {
    setSb((prev) => {
      const draft: SbData = structuredClone(prev);
      const out = fn(draft) ?? draft;
      if (accountRef.current) saveSb(accountRef.current, out);
      return out;
    });
  }, []);

  const startTrial = useCallback(async (product: NewProduct) => {
    const a = accountRef.current;
    if (!a) return;
    const next = await startProductTrial(a, product);
    accountRef.current = next;
    setAccountState(next);
  }, []);
  const startCourseworkTrial = useCallback(() => startTrial("coursework"), [startTrial]);

  const access = account ? accessOf(account) : null;
  const cwAccess: ProductAccess = account ? productAccess(account.products.coursework, account.bonusDays) : { kind: "none" };
  const sbAccess: ProductAccess = account ? productAccess(account.products.balance, account.bonusDays) : { kind: "none" };
  const erUsable = usable(access) && data.setupDone;
  const cwUsable = cw.setupDone && usable(cwAccess);
  const sbSync = sb.setupDone && sb.prefs.syncStudyPlans && usable(sbAccess);

  // Student Balance (when switched on): study plans never get more hours on a day than fit around shifts and classes.
  const erInput = useMemo(() => {
    if (!sbSync || !data.setupDone) return data;
    const raw = (d: ISODate) => (d in data.exceptions ? Number(data.exceptions[d]) || 0 : Number(data.weekly[weekdayMon0(d)]) || 0);
    const limits = studyLimits(sb, today, SYNC_DAYS, raw);
    return Object.keys(limits).length ? { ...data, exceptions: { ...data.exceptions, ...limits } } : data;
  }, [sbSync, data, sb, today]);
  const cwInput = useMemo(() => {
    if (!sbSync) return cw;
    const raw = (d: ISODate) => (d in cw.exceptions ? Number(cw.exceptions[d]) || 0 : Number(cw.weekly[weekdayMon0(d)]) || 0);
    const limits = studyLimits(sb, today, SYNC_DAYS, raw);
    return Object.keys(limits).length ? { ...cw, exceptions: { ...cw.exceptions, ...limits } } : cw;
  }, [sbSync, cw, sb, today]);

  const basePlan = useMemo(() => computePlan(erInput, today), [erInput, today]);
  const sharing = cw.prefs.shareWithExamRescue && data.setupDone && data.subjects.some((s) => s.examDate >= today);
  const together = useMemo(
    () => (sharing && cwUsable ? planTogether(erInput, cwInput, today, nowMinutes, basePlan) : null),
    [sharing, cwUsable, erInput, cwInput, today, nowMinutes, basePlan],
  );
  const soloCw = useMemo(() => (together ? null : computeCwPlan(cwInput, today, { nowMinutes })), [together, cwInput, today, nowMinutes]);
  const cwPlan = together ? together.cwPlan : soloCw!;
  const plan = together ? together.examPlan : basePlan;
  const crunch = !!together?.crunch;

  const studyLimitedDays = useMemo(() => {
    if (!sbSync) return [];
    const days = new Set<ISODate>();
    for (const [d, v] of Object.entries(erInput.exceptions)) if (d >= today && data.exceptions[d] !== v) days.add(d);
    for (const [d, v] of Object.entries(cwInput.exceptions)) if (d >= today && cw.exceptions[d] !== v) days.add(d);
    return [...days].sort().filter((d) => d <= addDays(today, 13));
  }, [sbSync, erInput, cwInput, data.exceptions, cw.exceptions, today]);

  // Study per day for Student Balance: logged time for past days (and what's already done today), planned time from today on.
  const studySource = useMemo<StudySource>(() => {
    const rev = new Map<ISODate, number>();
    const cwh = new Map<ISODate, number>();
    const add = (m: Map<ISODate, number>, d: ISODate, h: number) => m.set(d, (m.get(d) ?? 0) + (Number(h) || 0));
    if (erUsable) {
      for (const s of plan.sessions) add(rev, s.date, plan.sessionLen);
      for (const l of data.logs) if (l.date <= today) add(rev, l.date, l.hours);
    }
    if (cwUsable) {
      for (const s of cwPlan.sessions) add(cwh, s.date, s.hours);
      for (const l of cw.logs) if (l.date <= today) add(cwh, l.date, l.hours);
    }
    return { revision: (d) => rev.get(d) ?? 0, coursework: (d) => cwh.get(d) ?? 0 };
  }, [erUsable, cwUsable, plan, cwPlan, data.logs, cw.logs, today]);

  const ownedTools = useMemo(() => {
    const out: ToolId[] = [];
    if (access?.kind === "paid") out.push("exam-rescue");
    if (cwAccess.kind === "paid") out.push("coursework");
    if (sbAccess.kind === "paid") out.push("balance");
    return out;
  }, [access?.kind, cwAccess.kind, sbAccess.kind]);

  return (
    <Ctx.Provider
      value={{
        loading,
        error,
        account,
        setAccount: applyAccount,
        access,
        data,
        update,
        replaceData,
        plan,
        cw,
        updateCw,
        cwPlan,
        cwAccess,
        sharing: !!together,
        crunch,
        sb,
        updateSb,
        sbAccess,
        studySource,
        studyLimitedDays,
        startTrial,
        startCourseworkTrial,
        ownedTools,
        today,
        nowMinutes,
        refresh,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}

function migrate(d: AppData): AppData {
  const base = emptyData();
  return { ...base, ...d, settings: { ...base.settings, ...(d.settings || {}) } };
}
