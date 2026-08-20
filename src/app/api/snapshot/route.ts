import { NextResponse } from "next/server";
import { alpacaEnv, getAlpaca, mapAccount, mapOrder, mapPosition } from "@/lib/alpaca";
import { demoSnapshot, isDemoMode } from "@/lib/mock";
import type { Snapshot } from "@/lib/types";

// Alpaca SDK uses Node APIs; never cache — every poll must hit live state.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One round-trip returns the entire desk: account + positions + working orders. */
export async function GET() {
  if (isDemoMode) return NextResponse.json(demoSnapshot());

  try {
    const alpaca = getAlpaca();
    const [account, positions, orders] = await Promise.all([
      alpaca.getAccount(),
      alpaca.getPositions(),
      // The SDK types every field as required, so pass the full shape explicitly.
      alpaca.getOrders({
        status: "open",
        direction: "desc",
        limit: 50,
        nested: false,
        until: null,
        after: null,
        symbols: null,
      }),
    ]);

    const snapshot: Snapshot = {
      account: mapAccount(account),
      positions: (positions as any[]).map(mapPosition),
      orders: (orders as any[]).map(mapOrder),
      env: alpacaEnv,
      asOf: new Date().toISOString(),
    };
    return NextResponse.json(snapshot);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load snapshot";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
