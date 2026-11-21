import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  accessOf,
  flushAll,
  getAccount,
  onAuthChange,
  productAccess,
  saveCw,
  saveData,
  startProductTrial,
  type Access,
  type Account,
  type ProductAccess,
} from "./backend";
import { computePlan, type Plan } from "./engine";
import { todayISO } from "./dates";
import { emptyData, type AppData } from "./types";
import { computeCwPlan, type CwPlan } from "./cw/engine";
import { planTogether } from "./cw/shared";
import { emptyCw, normalizeCw, type CwData } from "./cw/types";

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
  /** Exam Rescue plan, with buffer time handed to Coursework Command where it's planned. */
  plan: Plan;
  // Coursework Command
  cw: CwData;
  updateCw: (fn: (d: CwData) => CwData | void) => void;
  cwPlan: CwPlan;
  cwAccess: ProductAccess;
  /** True when coursework is planned around Exam Rescue revision. */
  sharing: boolean;
  /** True when coursework had to take some time revision wanted, to meet a deadline. */
  crunch: boolean;
  startCourseworkTrial: () => Promise<void>;
  today: string;
  nowMinutes: number;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

const nowMins = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccountState] = useState<Account | null>(null);
  const [data, setData] = useState<AppData>(emptyData());
  const [cw, setCw] = useState<CwData>(emptyCw());
  const [today, setToday] = useState(todayISO());
  const [nowMinutes, setNowMinutes] = useState(nowMins());
  const accountRef = useRef<Account | null>(null);

  const applyAccount = useCallback((a: Account | null) => {
    accountRef.current = a;
    setAccountState(a);
    setData(a?.data ? migrate(a.data) : emptyData());
    setCw(a?.cw ? normalizeCw(a.cw) : emptyCw());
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
    // roll the plan over at midnight / when the tab wakes up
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

  const update = useCallback(
    (fn: (d: AppData) => AppData | void) => {
      setData((prev) => {
        const draft: AppData = structuredClone(prev);
        const out = fn(draft) ?? draft;
        if (accountRef.current) saveData(accountRef.current, out);
        return out;
      });
    },
    [],
  );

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

  const startCourseworkTrial = useCallback(async () => {
    const a = accountRef.current;
    if (!a) return;
    const next = await startProductTrial(a, "coursework");
    accountRef.current = next;
    setAccountState(next);
  }, []);

  const access = account ? accessOf(account) : null;
  const cwAccess: ProductAccess = account ? productAccess(account.products.coursework) : { kind: "none" };
  const cwUsable = cw.setupDone && (cwAccess.kind === "trial" || cwAccess.kind === "paid");

  const basePlan = useMemo(() => computePlan(data, today), [data, today]);
  const sharing = cw.prefs.shareWithExamRescue && data.setupDone && data.subjects.some((s) => s.examDate >= today);
  // When both tools are in use, coursework and revision are planned together from the same hours.
  const together = useMemo(() => (sharing && cwUsable ? planTogether(data, cw, today, nowMinutes, basePlan) : null), [sharing, cwUsable, data, cw, today, nowMinutes, basePlan]);
  const soloCw = useMemo(() => (together ? null : computeCwPlan(cw, today, { nowMinutes })), [together, cw, today, nowMinutes]);
  const cwPlan = together ? together.cwPlan : soloCw!;
  const plan = together ? together.examPlan : basePlan;
  const crunch = !!together?.crunch;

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
        startCourseworkTrial,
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
