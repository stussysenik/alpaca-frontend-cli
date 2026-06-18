"use client";

/*
 * Client-side data access. The browser only ever talks to OUR route handlers
 * (same-origin /api/*), never to Alpaca directly. SWR gives us polling,
 * request dedup, and revalidate-on-focus for free — the proven path for
 * "near-real-time without standing up a streaming server".
 *
 * Why polling and not a websocket for v1: the desk's *state* (account,
 * positions, working orders) changes on human timescales (seconds). A 1.5s
 * poll is indistinguishable from live to a person, and it cannot desync the way
 * a dropped websocket frame can. Live quote streaming for the chart is a later
 * additive layer, not a prerequisite.
 */
import useSWR from "swr";
import type { Bar, NewOrder, Order, Snapshot } from "./types";

async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

const POLL_MS = 1500;

export function useSnapshot() {
  return useSWR<Snapshot>("/api/snapshot", fetcher, {
    refreshInterval: POLL_MS,
    keepPreviousData: true,
    dedupingInterval: 500,
  });
}

export function useBars(symbol: string | null, timeframe: string) {
  return useSWR<{ bars: Bar[] }>(
    symbol ? `/api/bars?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}` : null,
    fetcher,
    { refreshInterval: 15_000, keepPreviousData: true },
  );
}

/** Generate an idempotency key so a double-submit can't become a double-buy. */
export function newClientOrderId(symbol: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `desk-${symbol.toLowerCase()}-${Date.now()}-${rand}`;
}

export async function submitOrder(order: NewOrder): Promise<Order> {
  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(order),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Order failed (${res.status})`);
  return body as Order;
}

export async function cancelOrder(id: string): Promise<void> {
  const res = await fetch(`/api/orders?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Cancel failed (${res.status})`);
  }
}

export async function closePosition(symbol: string): Promise<void> {
  const res = await fetch(`/api/positions?symbol=${encodeURIComponent(symbol)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Close failed (${res.status})`);
  }
}
