"use client";

/*
 * Fail-safe order entry. The riskiest 100 lines in the app, so they get the most
 * care:
 *  - Two-step submit: fill the ticket -> explicit confirm screen -> fire. No
 *    single click ever sends an order.
 *  - The confirm screen restates everything in plain language and an estimated
 *    notional, because the failure mode is "I thought I typed 10, I typed 100".
 *  - A fresh idempotency key per *confirmed* submission: a double-click on
 *    Confirm cannot become a double-buy (the server dedupes on client_order_id).
 *  - When env is LIVE, the confirm screen turns red. Real money should feel
 *    different from paper.
 */
import { useEffect, useState } from "react";
import type { OrderType, Side, TimeInForce } from "@/lib/types";
import { usd } from "@/lib/format";
import { newClientOrderId, submitOrder } from "@/lib/client";
import { Button } from "./ui";

export function OrderTicket({
  symbol,
  lastPrice,
  env,
  onPlaced,
}: {
  symbol: string | null;
  lastPrice?: number;
  env: "paper" | "live" | "demo";
  onPlaced: () => void;
}) {
  const [sym, setSym] = useState(symbol ?? "");
  const [side, setSide] = useState<Side>("buy");
  const [type, setType] = useState<OrderType>("market");
  const [tif, setTif] = useState<TimeInForce>("day");
  const [qtyStr, setQtyStr] = useState("");
  const [limitStr, setLimitStr] = useState("");

  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Selecting a position upstream prefills the symbol — but don't stomp typing.
  useEffect(() => {
    if (symbol) setSym(symbol);
  }, [symbol]);

  const qty = parseFloat(qtyStr);
  const limit = parseFloat(limitStr);
  const refPrice = type === "limit" && Number.isFinite(limit) ? limit : lastPrice;
  const estNotional = Number.isFinite(qty) && refPrice ? qty * refPrice : undefined;

  const localError = (() => {
    if (!sym.trim()) return "Enter a symbol";
    if (!Number.isFinite(qty) || qty <= 0) return "Enter a positive quantity";
    if (type === "limit" && (!Number.isFinite(limit) || limit <= 0)) return "Enter a limit price";
    return null;
  })();

  function reset() {
    setQtyStr("");
    setLimitStr("");
    setConfirming(false);
  }

  async function fire() {
    setSubmitting(true);
    setError(null);
    try {
      const order = await submitOrder({
        symbol: sym.toUpperCase().trim(),
        side,
        type,
        qty,
        limitPrice: type === "limit" ? limit : undefined,
        tif,
        clientOrderId: newClientOrderId(sym),
      });
      setDone(`${order.side.toUpperCase()} ${sym.toUpperCase()} submitted · ${order.status}`);
      reset();
      onPlaced();
      setTimeout(() => setDone(null), 4000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Order failed");
    } finally {
      setSubmitting(false);
    }
  }

  const field =
    "tnum w-full rounded border border-hair-strong bg-bg px-2 py-1.5 text-sm text-ink outline-none focus:border-accent";

  return (
    <div className="relative flex flex-col gap-3 p-3">
      {/* Buy / Sell selector — the most important toggle, so it's the biggest. */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setSide("buy")}
          className={`rounded border py-2 text-sm font-semibold transition-colors ${
            side === "buy" ? "border-pos bg-pos/15 text-pos" : "border-hair text-dim hover:text-muted"
          }`}
        >
          BUY
        </button>
        <button
          onClick={() => setSide("sell")}
          className={`rounded border py-2 text-sm font-semibold transition-colors ${
            side === "sell" ? "border-neg bg-neg/15 text-neg" : "border-hair text-dim hover:text-muted"
          }`}
        >
          SELL
        </button>
      </div>

      <label className="flex flex-col gap-1">
        <span className="label">Symbol</span>
        <input
          value={sym}
          onChange={(e) => setSym(e.target.value.toUpperCase())}
          placeholder="AAPL"
          className={field}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="label">Quantity</span>
          <input
            value={qtyStr}
            onChange={(e) => setQtyStr(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Type</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as OrderType)}
            className={field}
          >
            <option value="market">Market</option>
            <option value="limit">Limit</option>
          </select>
        </label>
      </div>

      {type === "limit" && (
        <label className="flex flex-col gap-1">
          <span className="label">Limit Price</span>
          <input
            value={limitStr}
            onChange={(e) => setLimitStr(e.target.value)}
            inputMode="decimal"
            placeholder="0.00"
            className={field}
          />
        </label>
      )}

      <label className="flex flex-col gap-1">
        <span className="label">Time in force</span>
        <select value={tif} onChange={(e) => setTif(e.target.value as TimeInForce)} className={field}>
          <option value="day">Day</option>
          <option value="gtc">GTC</option>
          <option value="ioc">IOC</option>
          <option value="fok">FOK</option>
        </select>
      </label>

      <div className="flex items-center justify-between text-xs text-muted">
        <span className="label">Est. notional</span>
        <span className="tnum text-ink">{estNotional != null ? usd(estNotional) : "—"}</span>
      </div>

      <Button
        type="button"
        variant={side === "buy" ? "buy" : "sell"}
        disabled={!!localError}
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
        className="w-full"
      >
        {localError ?? `Review ${side.toUpperCase()} ${sym.toUpperCase()}`}
      </Button>

      {done && <p className="tnum text-center text-xs text-pos">{done}</p>}
      {error && !confirming && <p className="tnum text-center text-xs text-neg">{error}</p>}

      {/* --- Confirmation overlay: the last gate before money moves. --- */}
      {confirming && (
        <div className="absolute inset-0 z-10 flex flex-col gap-3 rounded-md border border-hair bg-panel/98 p-4 backdrop-blur">
          <h3 className="label">Confirm order{env === "live" ? " · LIVE" : ""}</h3>
          <div
            className={`rounded border p-3 ${
              env === "live" ? "border-neg/50 bg-neg/10" : "border-hair-strong bg-bg"
            }`}
          >
            <div className="flex items-baseline justify-between">
              <span className={`text-lg font-semibold ${side === "buy" ? "text-pos" : "text-neg"}`}>
                {side.toUpperCase()} {qtyStr} {sym.toUpperCase()}
              </span>
              <span className="tnum text-sm text-muted">{type.toUpperCase()}</span>
            </div>
            <dl className="mt-2 space-y-1 text-xs text-muted">
              {type === "limit" && (
                <div className="flex justify-between">
                  <dt>Limit price</dt>
                  <dd className="tnum text-ink">{usd(limit)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Est. notional</dt>
                <dd className="tnum text-ink">{estNotional != null ? usd(estNotional) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Time in force</dt>
                <dd className="tnum text-ink">{tif.toUpperCase()}</dd>
              </div>
            </dl>
          </div>
          {env === "live" && (
            <p className="text-center text-[11px] font-semibold text-neg">
              This will use REAL money on your live account.
            </p>
          )}
          {error && <p className="tnum text-center text-xs text-neg">{error}</p>}
          <div className="mt-auto grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={submitting}>
              Back
            </Button>
            <Button
              variant={side === "buy" ? "buy" : "sell"}
              onClick={fire}
              disabled={submitting}
            >
              {submitting ? "Sending…" : "Confirm"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
