import { useEffect, useState } from "react";
import { Card } from "./ui";

/**
 * "Get the app" row. Shows the right way to install Clutch Up! on this device:
 *  - Chrome / Edge / Android: a real Install button (browser install prompt)
 *  - iPhone / iPad Safari: Share → Add to Home Screen
 *  - Mac Safari: File → Add to Dock
 * Hidden when already running as an installed app, and where installing isn't possible.
 */

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it for our own button
    deferred = e as PromptEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
}

function isInstalled(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function platform(): "ios" | "mac-safari" | "other" {
  const ua = navigator.userAgent;
  const iPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || iPadOS) return "ios";
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua);
  if (/Macintosh/.test(ua) && safari) return "mac-safari";
  return "other";
}

function AppIcon() {
  return <img src="/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-[12px] shadow-[0_4px_14px_-4px_rgba(0,0,0,0.45)]" />;
}

export function InstallApp({ className = "" }: { className?: string }) {
  const [, force] = useState(0);
  const [installed, setInstalled] = useState(isInstalled);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const f = () => {
      force((n) => n + 1);
      setInstalled(isInstalled());
    };
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);

  if (installed) return null;
  const p = platform();
  const canPrompt = !!deferred;

  let body: React.ReactNode = null;
  if (done) {
    body = <span className="text-xs text-[var(--tx-475569)]">Installed. You'll find Clutch Up! with your other apps.</span>;
  } else if (canPrompt) {
    body = <span className="text-xs text-[var(--tx-475569)]">Its own window and icon, opens instantly.</span>;
  } else if (p === "ios") {
    body = (
      <span className="text-xs text-[var(--tx-475569)]">
        In Safari, tap <b>Share</b> <ShareGlyph /> then <b>Add to Home Screen</b>.
      </span>
    );
  } else if (p === "mac-safari") {
    body = (
      <span className="text-xs text-[var(--tx-475569)]">
        In Safari's menu bar, choose <b>File → Add to Dock</b>.
      </span>
    );
  } else {
    return null; // e.g. Firefox desktop: can't install, so don't show anything
  }

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    if (outcome === "accepted") setDone(true);
    force((n) => n + 1);
  };

  return (
    <Card className={`p-4 flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        <AppIcon />
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-[15px] font-bold">Get the app</span>
          {body}
        </div>
      </div>
      {canPrompt && !done && (
        <button type="button" onClick={install} className="glass-btn h-10 px-5 rounded-full text-sm font-semibold text-white">
          Install
        </button>
      )}
    </Card>
  );
}

function ShareGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="inline -mt-0.5">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}
