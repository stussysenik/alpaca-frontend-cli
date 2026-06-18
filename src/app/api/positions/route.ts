import { NextRequest, NextResponse } from "next/server";
import { getAlpaca } from "@/lib/alpaca";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liquidate an entire position by symbol (submits a closing market order). */
export async function DELETE(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol")?.toUpperCase();
  if (!symbol || !/^[A-Z.]{1,8}$/.test(symbol)) {
    return NextResponse.json({ error: "Invalid or missing symbol" }, { status: 400 });
  }
  try {
    const alpaca = getAlpaca();
    await alpaca.closePosition(symbol);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Close failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
