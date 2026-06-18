/*
 * Number formatting is a correctness surface, not a cosmetic one.
 * A trader misreading "1234.5" as "12345" loses money. Rules:
 *  - Money always 2dp, grouped, with explicit sign when it's a delta.
 *  - Percentages always signed, 2dp.
 *  - We never round in a way that hides a loss as a gain.
 */

const money = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Plain USD amount, grouped to 2dp. e.g. 12,340.50 */
export function usd(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return money.format(n);
}

/** Signed delta with a leading + or − (true minus glyph for alignment). */
export function signedUsd(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${sign}${money.format(Math.abs(n))}`;
}

/** Signed percentage. Input is a ratio fraction? No — input is already percent. */
export function signedPct(pct: number): string {
  if (!Number.isFinite(pct)) return "—";
  const sign = pct > 0 ? "+" : pct < 0 ? "−" : "";
  return `${sign}${Math.abs(pct).toFixed(2)}%`;
}

export function qty(n: number): string {
  if (!Number.isFinite(n)) return "—";
  // Whole shares show no decimals; fractional shares show up to 4.
  return Number.isInteger(n) ? n.toString() : n.toFixed(4).replace(/0+$/, "");
}

/** Direction of a number — drives color and nothing else. */
export type Dir = "pos" | "neg" | "flat";
export function dir(n: number): Dir {
  return n > 0 ? "pos" : n < 0 ? "neg" : "flat";
}

/** Tailwind text color for a direction. Color carries meaning, per Tufte. */
export function dirColor(n: number): string {
  const d = dir(n);
  return d === "pos" ? "text-pos" : d === "neg" ? "text-neg" : "text-muted";
}

/** "3s ago" style relative time for the staleness indicator. */
export function ago(iso: string, nowMs: number): string {
  const diff = Math.max(0, nowMs - new Date(iso).getTime());
  const s = Math.round(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.round(m / 60)}h ago`;
}
