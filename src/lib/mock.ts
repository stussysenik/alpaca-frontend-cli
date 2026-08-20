/*
 * Demo mode. Auto-activates when ALPACA_KEY_ID / ALPACA_SECRET_KEY are absent.
 * All data is synthetic — no network calls, no keys required.
 * SERVER ONLY: never import this from a Client Component.
 */
import type { Account, Bar, Order, Position, Snapshot } from "./types";

export const isDemoMode = !process.env.ALPACA_KEY_ID || !process.env.ALPACA_SECRET_KEY;

// --- deterministic RNG seeded by a string (xorshift32) ---

function hashStr(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (((h << 5) + h) + s.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

function mkRng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >> 17; s ^= s << 5;
    return (s >>> 0) / 0xffffffff;
  };
}

// --- static demo fixtures ---

const DEMO_ACCOUNT: Account = {
  equity:         87_432.15,
  lastEquity:     86_900.00,
  buyingPower:    45_000.00,
  cash:           22_855.95,
  daytradeCount:  1,
  patternDayTrader: false,
  status:   "ACTIVE",
  currency: "USD",
};

function makeDemoPositions(): Position[] {
  return [
    { symbol: "AAPL", qty: 25, side: "long", avgEntry: 178.50, current: 181.20, marketValue: 4530.00, costBasis: 4462.50, unrealizedPL:   67.50, unrealizedPLPct:  1.51, changeTodayPct:  0.82 },
    { symbol: "MSFT", qty: 10, side: "long", avgEntry: 415.00, current: 425.80, marketValue: 4258.00, costBasis: 4150.00, unrealizedPL:  108.00, unrealizedPLPct:  2.60, changeTodayPct:  1.34 },
    { symbol: "NVDA", qty:  5, side: "long", avgEntry: 480.00, current: 503.50, marketValue: 2517.50, costBasis: 2400.00, unrealizedPL:  117.50, unrealizedPLPct:  4.90, changeTodayPct:  2.15 },
    { symbol: "TSLA", qty: 15, side: "long", avgEntry: 195.00, current: 189.30, marketValue: 2839.50, costBasis: 2925.00, unrealizedPL:  -85.50, unrealizedPLPct: -2.92, changeTodayPct: -1.18 },
    { symbol: "AMZN", qty:  8, side: "long", avgEntry: 185.00, current: 191.40, marketValue: 1531.20, costBasis: 1480.00, unrealizedPL:   51.20, unrealizedPLPct:  3.46, changeTodayPct:  0.63 },
  ];
}

function makeDemoOrders(): Order[] {
  const now = Date.now();
  return [
    {
      id: "demo-ord-1",
      clientOrderId: "desk-googl-demo-001",
      symbol: "GOOGL",
      side: "buy",
      type: "limit",
      qty: 3,
      notional: null,
      filledQty: 0,
      limitPrice: 172.50,
      status: "new",
      phase: "working",
      tif: "day",
      submittedAt: new Date(now - 120_000).toISOString(),
      filledAvgPrice: null,
    },
    {
      id: "demo-ord-2",
      clientOrderId: "desk-aapl-demo-002",
      symbol: "AAPL",
      side: "sell",
      type: "limit",
      qty: 5,
      notional: null,
      filledQty: 0,
      limitPrice: 185.00,
      status: "new",
      phase: "working",
      tif: "gtc",
      submittedAt: new Date(now - 600_000).toISOString(),
      filledAvgPrice: null,
    },
  ];
}

export function demoSnapshot(): Snapshot {
  return {
    account:   DEMO_ACCOUNT,
    positions: makeDemoPositions(),
    orders:    makeDemoOrders(),
    env:       "demo",
    asOf:      new Date().toISOString(),
  };
}

// --- bar generator ---

const TF_SPEC: Record<string, { intervalMs: number; count: number }> = {
  "1Min":  { intervalMs:    60_000, count: 360 },
  "5Min":  { intervalMs:   300_000, count: 500 },
  "15Min": { intervalMs:   900_000, count: 450 },
  "1Hour": { intervalMs: 3_600_000, count: 480 },
  "1Day":  { intervalMs: 86_400_000, count: 365 },
};

export function demoBars(symbol: string, tfKey: string): Bar[] {
  const spec = TF_SPEC[tfKey] ?? TF_SPEC["5Min"];
  const rng = mkRng(hashStr(symbol + tfKey));

  const basePrice = 50 + (hashStr(symbol) % 900);
  const nowSec = Math.floor(Date.now() / 1000);
  const intervalSec = Math.floor(spec.intervalMs / 1000);
  const startTime = nowSec - spec.count * intervalSec;

  let price = basePrice;
  const bars: Bar[] = [];
  for (let i = 0; i < spec.count; i++) {
    const drift = (rng() - 0.495) * 0.014;
    const range = price * (0.004 + rng() * 0.014);
    const open  = price;
    const close = open * (1 + drift);
    const high  = Math.max(open, close) + range * rng();
    const low   = Math.max(0.01, Math.min(open, close) - range * rng());
    bars.push({
      time:   startTime + i * intervalSec,
      open:   +open.toFixed(2),
      high:   +high.toFixed(2),
      low:    +low.toFixed(2),
      close:  +close.toFixed(2),
      volume: Math.floor(5_000 + rng() * 800_000),
    });
    price = close;
  }
  return bars;
}

// --- order stub returned when an order is placed in demo mode ---

export function demoOrderResponse(body: {
  symbol: string;
  side: "buy" | "sell";
  type: string;
  qty: number;
  limitPrice?: number;
  tif?: string;
  clientOrderId: string;
}): Order {
  return {
    id:            `demo-${Date.now()}`,
    clientOrderId: body.clientOrderId,
    symbol:        body.symbol.toUpperCase(),
    side:          body.side,
    type:          body.type,
    qty:           body.qty,
    notional:      null,
    filledQty:     0,
    limitPrice:    body.limitPrice ?? null,
    status:        "new",
    phase:         "working",
    tif:           body.tif ?? "day",
    submittedAt:   new Date().toISOString(),
    filledAvgPrice: null,
  };
}
