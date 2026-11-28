import { BuyNote } from "../screens/Legal";
// Single tools and bundles, with the best option for this student shown first.
import { useState } from "react";
import { useStore } from "../lib/store";
import { DEMO_MODE, demoGrant, offerLink, redeemCode } from "../lib/backend";
import { OFFERS, PASS_MONTHS, TOOL_NAMES, bundleUpsell, money, optionsFor, type OfferId, type ToolId } from "../lib/pricing";
import { Icon } from "./ui";

export function useBuy() {
  const { account, setAccount } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const buy = (id: OfferId, after?: () => void) => {
    if (!account) return;
    const link = offerLink(account, id);
    if (link) window.location.href = link;
    else if (DEMO_MODE) {
      setAccount(demoGrant(account, OFFERS[id].tools));
      after?.();
    } else setMsg(`${OFFERS[id].name} isn't on sale yet. Please check back soon.`);
  };
  return { buy, msg };
}

const onSale = (id: OfferId) => DEMO_MODE || !!OFFERS[id].url;

/** Every way to unlock the tools the student doesn't have yet. */
export function OfferList() {
  const { ownedTools } = useStore();
  const { buy, msg } = useBuy();
  const [all, setAll] = useState(false);
  const opts = optionsFor(ownedTools);
  if (!opts.length)
    return <p className="m-0 text-sm text-[var(--tx-15803D)] font-semibold flex items-center gap-1.5">{Icon.check()} You have every Clutch Up! tool. Nice.</p>;
  return (
    <div className="flex flex-col gap-2">
      {(all ? opts : opts.slice(0, 3)).map(({ offer, saving, renews, recommended }) => (
        <div key={offer.id} className={`rounded-2xl p-4 flex flex-wrap items-center gap-3 bg-[var(--bg-FFFFFF)] ${recommended ? "border-2 border-[var(--bd-1D4ED8)]" : "border border-[var(--bd-E2E8F0)]"}`}>
          <div className="flex-1 min-w-[200px] flex flex-col gap-1">
            <span className="flex items-center gap-2 flex-wrap">
              <b className="text-[15px]">{offer.name}</b>
              {recommended && <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[var(--bg-1D4ED8)] text-white">Best for you</span>}
              {saving > 0 && <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[var(--bg-DCFCE7)] text-[var(--tx-14532D)]">Save {money(saving)}</span>}
            </span>
            <span className="text-xs text-[var(--tx-475569)]">
              {offer.tools.map((t) => TOOL_NAMES[t]).join(" · ")} · {PASS_MONTHS} months · pay once
              {renews.length > 0 && ` · adds ${PASS_MONTHS} months to ${renews.map((t) => TOOL_NAMES[t]).join(" and ")}`}
            </span>
          </div>
          <span className="font-extrabold text-lg">{offer.label}</span>
          {onSale(offer.id) ? (
            <button onClick={() => buy(offer.id)} className={`h-10 px-4 rounded-xl font-bold text-sm flex items-center gap-1.5 ${recommended ? "bg-[var(--bg-1D4ED8)] text-white" : "border border-[var(--bd-CBD5E1)]"}`}>
              {Icon.lock()} {DEMO_MODE && !offer.url ? "Unlock (demo)" : "Buy"}
            </button>
          ) : (
            <span className="h-10 px-3 rounded-xl bg-[var(--bg-F1F5F9)] text-[var(--tx-64748B)] text-xs font-bold flex items-center">Not on sale yet</span>
          )}
        </div>
      ))}
      {opts.length > 3 && (
        <button onClick={() => setAll(!all)} className="self-start text-sm font-semibold text-[var(--tx-1D4ED8)] min-h-11">
          {all ? "Show fewer options" : `Show all ${opts.length} options`}
        </button>
      )}
      {msg && (
        <p role="alert" className="m-0 text-sm text-[var(--tx-B91C1C)]">
          {msg}
        </p>
      )}
      <BuyNote className="mt-1" />
    </div>
  );
}

/** Small "get it in a bundle" card for a tool's own unlock screen. */
export function BundleNudge({ tool }: { tool: ToolId }) {
  const { ownedTools } = useStore();
  const { buy, msg } = useBuy();
  const up = bundleUpsell(tool, ownedTools);
  if (!up || !onSale(up.offer.id)) return null;
  return (
    <div className="border border-[var(--bd-BFDBFE)] bg-[var(--bg-FFFFFF)] rounded-2xl px-4 py-3 flex items-center gap-3">
      <span className="flex-1 text-sm">
        <b>{up.offer.name}</b> for {up.offer.label}
        <span className="block text-xs text-[var(--tx-475569)]">
          {up.offer.tools.map((t) => TOOL_NAMES[t]).join(" + ")}
          {up.saving > 0 ? ` · save ${money(up.saving)}` : ""}
        </span>
        {msg && <span className="block text-xs text-[var(--tx-B91C1C)]">{msg}</span>}
      </span>
      <button onClick={() => buy(up.offer.id)} className="h-10 px-3.5 rounded-xl border border-[var(--bd-1D4ED8)] text-[var(--tx-1D4ED8)] font-bold text-sm">
        Get bundle
      </button>
    </div>
  );
}

/** "Have a code?" box: redeems a store, school or gift code. A code can unlock one tool or all three. */
export function RedeemBox() {
  const { refresh } = useStore();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      await redeemCode(code);
      await refresh();
      setCode("");
      setMsg({ ok: true, text: "Code redeemed. Your tools are unlocked." });
    } catch (x) {
      setMsg({ ok: false, text: x instanceof Error ? x.message : "That code didn't work." });
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-start text-sm font-semibold text-[var(--tx-2563EB)] underline underline-offset-2">
        Have a code? Redeem it
      </button>
    );

  return (
    <form onSubmit={redeem} className="flex flex-col gap-2 rounded-2xl border border-[var(--bd-E2E8F0)] bg-[var(--bg-FFFFFF)] p-4">
      <label htmlFor="redeem-code" className="text-sm font-bold">
        Redeem a code
      </label>
      <div className="flex gap-2">
        <input
          id="redeem-code"
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="CLUTCH-XXXX-XXXX"
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--bd-CBD5E1)] px-3 text-[16px] uppercase placeholder:normal-case"
        />
        <button disabled={busy} className="h-11 rounded-xl bg-[var(--bg-14213D)] px-4 text-sm font-bold text-white disabled:opacity-60">
          {busy ? "Checking…" : "Redeem"}
        </button>
      </div>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`m-0 text-sm ${msg.ok ? "text-[var(--tx-15803D)]" : "text-[var(--tx-B91C1C)]"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
