/*
 * SERVER ONLY. This module reads secret keys from the environment and talks to
 * Alpaca directly. It must never be imported into a Client Component — keys in
 * the browser = anyone can drain the account. Only route handlers import this.
 *
 * The single env switch ALPACA_ENV decides paper vs. live. Dev default is paper
 * so that clicking around while building cannot fire a real order by accident.
 * Flip to live with one variable when you trust the order path.
 */
import Alpaca from "@alpacahq/alpaca-trade-api";
import type { Account, Bar, Order, OrderPhase, Position } from "./types";

export const alpacaEnv: "paper" | "live" =
  process.env.ALPACA_ENV === "live" ? "live" : "paper";

/** Free Alpaca accounts get IEX market data; paid accounts can use "sip". */
export const dataFeed = process.env.ALPACA_DATA_FEED || "iex";

export function getAlpaca() {
  const keyId = process.env.ALPACA_KEY_ID;
  const secretKey = process.env.ALPACA_SECRET_KEY;
  if (!keyId || !secretKey) {
    throw new Error(
      "Missing ALPACA_KEY_ID / ALPACA_SECRET_KEY. Copy .env.local.example to .env.local and fill in your keys.",
    );
  }
  return new Alpaca({ keyId, secretKey, paper: alpacaEnv !== "live" });
}

const n = (v: unknown): number => {
  const x = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(x) ? x : 0;
};

function phaseOf(status: string): OrderPhase {
  switch (status) {
    case "new":
    case "accepted":
    case "pending_new":
    case "accepted_for_bidding":
    case "partially_filled":
    case "pending_replace":
    case "pending_cancel":
    case "replaced":
      return "working";
    case "filled":
      return "filled";
    case "canceled":
    case "expired":
    case "rejected":
    case "done_for_day":
    case "stopped":
    case "suspended":
      return "canceled";
    default:
      return "unknown";
  }
}

// --- Mappers: raw Alpaca entity (any) -> typed DTO, exactly once. ---

export function mapAccount(a: any): Account {
  return {
    equity: n(a.equity),
    lastEquity: n(a.last_equity),
    buyingPower: n(a.buying_power),
    cash: n(a.cash),
    daytradeCount: n(a.daytrade_count),
    patternDayTrader: Boolean(a.pattern_day_trader),
    status: String(a.status ?? "UNKNOWN"),
    currency: String(a.currency ?? "USD"),
  };
}

export function mapPosition(p: any): Position {
  return {
    symbol: String(p.symbol),
    qty: n(p.qty),
    side: p.side === "short" ? "short" : "long",
    avgEntry: n(p.avg_entry_price),
    current: n(p.current_price),
    marketValue: n(p.market_value),
    costBasis: n(p.cost_basis),
    unrealizedPL: n(p.unrealized_pl),
    unrealizedPLPct: n(p.unrealized_plpc) * 100,
    changeTodayPct: n(p.change_today) * 100,
  };
}

export function mapOrder(o: any): Order {
  const status = String(o.status ?? "unknown");
  return {
    id: String(o.id),
    clientOrderId: String(o.client_order_id ?? ""),
    symbol: String(o.symbol),
    side: o.side === "sell" ? "sell" : "buy",
    type: String(o.type ?? o.order_type ?? "market"),
    qty: o.qty != null ? n(o.qty) : null,
    notional: o.notional != null ? n(o.notional) : null,
    filledQty: n(o.filled_qty),
    limitPrice: o.limit_price != null ? n(o.limit_price) : null,
    status,
    phase: phaseOf(status),
    tif: String(o.time_in_force ?? "day"),
    submittedAt: String(o.submitted_at ?? o.created_at ?? new Date().toISOString()),
    filledAvgPrice: o.filled_avg_price != null ? n(o.filled_avg_price) : null,
  };
}

export function mapBar(b: any): Bar {
  // entityV2 bar fields: Timestamp, OpenPrice, HighPrice, LowPrice, ClosePrice, Volume
  const t = b.Timestamp ?? b.t ?? b.timestamp;
  return {
    time: Math.floor(new Date(t).getTime() / 1000),
    open: n(b.OpenPrice ?? b.o),
    high: n(b.HighPrice ?? b.h),
    low: n(b.LowPrice ?? b.l),
    close: n(b.ClosePrice ?? b.c),
    volume: n(b.Volume ?? b.v),
  };
}
