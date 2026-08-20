import { NextRequest, NextResponse } from "next/server";
import { dataFeed, getAlpaca, mapBar } from "@/lib/alpaca";
import { demoBars, isDemoMode } from "@/lib/mock";
import type { Bar } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Whitelist of timeframes the chart offers. Anything else is rejected, not passed through.
const TIMEFRAMES: Record<string, { tf: string; lookbackMs: number }> = {
  "1Min": { tf: "1Min", lookbackMs: 1000 * 60 * 60 * 6 },
  "5Min": { tf: "5Min", lookbackMs: 1000 * 60 * 60 * 24 * 3 },
  "15Min": { tf: "15Min", lookbackMs: 1000 * 60 * 60 * 24 * 7 },
  "1Hour": { tf: "1Hour", lookbackMs: 1000 * 60 * 60 * 24 * 30 },
  "1Day": { tf: "1Day", lookbackMs: 1000 * 60 * 60 * 24 * 365 },
};

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol")?.toUpperCase().trim();
  const tfKey = req.nextUrl.searchParams.get("timeframe") || "5Min";

  if (!symbol || !/^[A-Z.]{1,8}$/.test(symbol)) {
    return NextResponse.json({ error: "Invalid or missing symbol" }, { status: 400 });
  }
  const spec = TIMEFRAMES[tfKey];
  if (!spec) {
    return NextResponse.json({ error: `Unsupported timeframe: ${tfKey}` }, { status: 400 });
  }

  if (isDemoMode) return NextResponse.json({ bars: demoBars(symbol, tfKey) });

  try {
    const alpaca = getAlpaca();
    const start = new Date(Date.now() - spec.lookbackMs).toISOString();
    const bars: Bar[] = [];
    const it = alpaca.getBarsV2(symbol, { timeframe: spec.tf, start, limit: 1000, feed: dataFeed });
    for await (const b of it) bars.push(mapBar(b));

    // lightweight-charts requires strictly ascending, de-duplicated timestamps.
    bars.sort((a, b) => a.time - b.time);
    const deduped = bars.filter((b, i) => i === 0 || b.time !== bars[i - 1].time);

    return NextResponse.json({ bars: deduped });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load bars";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
