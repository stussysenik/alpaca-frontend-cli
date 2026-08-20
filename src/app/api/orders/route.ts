import { NextRequest, NextResponse } from "next/server";
import { getAlpaca, mapOrder } from "@/lib/alpaca";
import { demoOrderResponse, isDemoMode } from "@/lib/mock";
import type { NewOrder } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Server-side order guards. This is the last line of defense before real money
 * moves. The client also validates, but the client cannot be trusted — these
 * checks run regardless of what the browser sent.
 */
const MAX_QTY = 100_000; // fat-finger ceiling on share count
const MAX_LIMIT_PRICE = 1_000_000;

function validate(o: Partial<NewOrder>): { ok: true; order: NewOrder } | { ok: false; error: string } {
  if (!o.symbol || !/^[A-Za-z.]{1,8}$/.test(o.symbol)) return { ok: false, error: "Invalid symbol" };
  if (o.side !== "buy" && o.side !== "sell") return { ok: false, error: "Side must be buy or sell" };
  if (o.type !== "market" && o.type !== "limit") return { ok: false, error: "Type must be market or limit" };
  if (typeof o.qty !== "number" || !Number.isFinite(o.qty) || o.qty <= 0)
    return { ok: false, error: "Quantity must be a positive number" };
  if (o.qty > MAX_QTY) return { ok: false, error: `Quantity exceeds safety cap (${MAX_QTY})` };
  if (o.type === "limit") {
    if (typeof o.limitPrice !== "number" || !Number.isFinite(o.limitPrice) || o.limitPrice <= 0)
      return { ok: false, error: "Limit order requires a positive limit price" };
    if (o.limitPrice > MAX_LIMIT_PRICE) return { ok: false, error: "Limit price exceeds safety cap" };
  }
  const tif = o.tif ?? "day";
  if (!["day", "gtc", "ioc", "fok"].includes(tif)) return { ok: false, error: "Invalid time-in-force" };
  if (!o.clientOrderId) return { ok: false, error: "Missing idempotency key" };

  return {
    ok: true,
    order: {
      symbol: o.symbol.toUpperCase(),
      side: o.side,
      type: o.type,
      qty: o.qty,
      limitPrice: o.limitPrice,
      tif: tif as NewOrder["tif"],
      clientOrderId: o.clientOrderId,
    },
  };
}

/** Submit an order. Idempotent via client_order_id — a retry won't double-fill. */
export async function POST(req: NextRequest) {
  let body: Partial<NewOrder>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
  }

  const v = validate(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 422 });
  const o = v.order;

  if (isDemoMode) return NextResponse.json(demoOrderResponse(o), { status: 201 });

  try {
    const alpaca = getAlpaca();
    const created = await alpaca.createOrder({
      symbol: o.symbol,
      qty: o.qty,
      side: o.side,
      type: o.type,
      time_in_force: o.tif,
      ...(o.type === "limit" ? { limit_price: o.limitPrice } : {}),
      client_order_id: o.clientOrderId,
    });
    return NextResponse.json(mapOrder(created), { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Order rejected";
    return NextResponse.json({ error: msg }, { status: 422 });
  }
}

/** Cancel a working order by id. */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing order id" }, { status: 400 });
  if (isDemoMode) return NextResponse.json({ ok: true });
  try {
    const alpaca = getAlpaca();
    await alpaca.cancelOrder(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Cancel failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
