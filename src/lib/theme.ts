// Light / dark theme. The choice ("system", "light" or "dark") is kept in this browser.
// Colours come from CSS variables in theme-tokens.css; tx() turns a design hex into its themed text colour.
import { useEffect, useState } from "react";

export type ThemePref = "system" | "light" | "dark";
const KEY = "clutchup.theme";

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

const media = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null);

export function resolveTheme(p: ThemePref): "light" | "dark" {
  if (p === "system") return media()?.matches ? "dark" : "light";
  return p;
}

export function applyTheme(p: ThemePref = getThemePref()) {
  const t = resolveTheme(p);
  document.documentElement.dataset.theme = t;
  document.documentElement.style.colorScheme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#0A101D" : "#F8FAFC");
}

/** Save the choice and switch with a soft circular reveal that grows from where you tapped. */
export function setThemePref(p: ThemePref, from?: { x: number; y: number }) {
  try {
    if (p === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, p);
  } catch {
    /* private mode: still applies for this visit */
  }
  const root = document.documentElement;
  const before = root.dataset.theme;
  const after = resolveTheme(p);
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const done = () => window.dispatchEvent(new Event("clutchup-theme"));
  if (before !== after && doc.startViewTransition && !reduce) {
    root.style.setProperty("--vt-x", `${from?.x ?? window.innerWidth / 2}px`);
    root.style.setProperty("--vt-y", `${from?.y ?? 0}px`);
    doc.startViewTransition(() => applyTheme(p));
    done();
    return;
  }
  root.classList.add("theme-fade");
  applyTheme(p);
  window.setTimeout(() => root.classList.remove("theme-fade"), 320);
  done();
}

/** Follow the phone's setting while the choice is "system". Call once at start-up. */
export function watchSystemTheme() {
  const m = media();
  m?.addEventListener?.("change", () => getThemePref() === "system" && applyTheme("system"));
}

export function useThemePref(): [ThemePref, (p: ThemePref, from?: { x: number; y: number }) => void] {
  const [p, setP] = useState(getThemePref);
  useEffect(() => {
    const on = () => setP(getThemePref());
    window.addEventListener("clutchup-theme", on);
    return () => window.removeEventListener("clutchup-theme", on);
  }, []);
  return [p, setThemePref];
}

/** A design text colour as a theme-aware CSS colour, e.g. tx("#1E3A8A"). */
export function tx(hex: string): string {
  const h = hex.replace("#", "").toUpperCase();
  return `var(--tx-${h}, ${hex})`;
}
/** A design background colour as a theme-aware CSS colour. */
export function bgc(hex: string): string {
  const h = hex.replace("#", "").toUpperCase();
  return `var(--bg-${h}, ${hex})`;
}
