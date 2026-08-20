/*
 * Clean DTOs at our boundary.
 *
 * The Alpaca SDK is loosely typed (`any` everywhere), so we never let its raw
 * shapes leak into the app. Routes map raw entities -> these types once, and the
 * rest of the codebase only ever sees well-typed, camelCase, number-typed data.
 *
 * Money note: Alpaca returns numbers as strings ("1234.56"). We parse to number
 * at the boundary. For a retail dashboard JS doubles are fine to 2dp; if this
 * ever did clearing/settlement you'd move to integer cents or decimal.js.
 */

export type Side = "buy" | "sell";
export type OrderType = "market" | "limit";
export type TimeInForce = "day" | "gtc" | "ioc" | "fok";

export interface Account {
  equity: number;
  lastEquity: number; // yesterday's close — basis for "today" P&L
  buyingPower: number;
  cash: number;
  daytradeCount: number;
  patternDayTrader: boolean;
  status: string;
  currency: string;
}

export interface Position {
  symbol: string;
  qty: number;
  side: "long" | "short";
  avgEntry: number;
  current: number;
  marketValue: number;
  costBasis: number;
  unrealizedPL: number;
  unrealizedPLPct: number;
  changeTodayPct: number;
}

/*
 * The order lifecycle, as a state machine (the "XState instinct", typed).
 * Alpaca's status strings collapse into a handful of meaningful phases. Modeling
 * it this way is what lets the UI reason about "is this still working?" honestly.
 */
export type OrderPhase =
  | "working" // new, accepted, pending_new, partially_filled
  | "filled"
  | "canceled" // canceled, expired, rejected, done_for_day
  | "unknown";

export interface Order {
  id: string;
  clientOrderId: string;
  symbol: string;
  side: Side;
  type: string;
  qty: number | null;
  notional: number | null;
  filledQty: number;
  limitPrice: number | null;
  status: string;
  phase: OrderPhase;
  tif: string;
  submittedAt: string;
  filledAvgPrice: number | null;
}

export interface Bar {
  time: number; // unix seconds, ascending, unique — lightweight-charts contract
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** One poll returns the whole desk in a single round-trip. */
export interface Snapshot {
  account: Account;
  positions: Position[];
  orders: Order[]; // open/working orders only
  env: "paper" | "live" | "demo";
  asOf: string; // ISO — drives the staleness indicator
}

/** What the order ticket submits. Validated server-side before it touches Alpaca. */
export interface NewOrder {
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  limitPrice?: number;
  tif: TimeInForce;
  /** Idempotency key: a double-click must never become a double-buy. */
  clientOrderId: string;
}
