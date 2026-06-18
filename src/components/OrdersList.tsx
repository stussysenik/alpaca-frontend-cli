"use client";

/*
 * Working orders. Each row shows where it is in its lifecycle (the `phase` we
 * derived server-side) and how much has filled. Cancel is one click but the
 * button reflects in-flight state so a trader never double-cancels.
 */
import { useState } from "react";
import type { Order } from "@/lib/types";
import { qty as fmtQty, usd } from "@/lib/format";
import { cancelOrder } from "@/lib/client";

export function OrdersList({ orders, onMutate }: { orders: Order[]; onMutate: () => void }) {
  const [canceling, setCanceling] = useState<string | null>(null);

  async function handleCancel(id: string) {
    setCanceling(id);
    try {
      await cancelOrder(id);
      onMutate();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Cancel failed");
    } finally {
      setCanceling(null);
    }
  }

  if (orders.length === 0) {
    return <div className="grid flex-1 place-items-center text-sm text-dim">No working orders</div>;
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <ul className="divide-y divide-hair/60">
        {orders.map((o) => {
          const filledFrac = o.qty ? o.filledQty / o.qty : 0;
          return (
            <li key={o.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span
                className={`tnum w-9 text-center text-[10px] font-semibold ${
                  o.side === "buy" ? "text-pos" : "text-neg"
                }`}
              >
                {o.side.toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-medium text-ink">{o.symbol}</span>
                  <span className="tnum text-xs text-muted">
                    {fmtQty(o.qty ?? 0)} @ {o.limitPrice ? usd(o.limitPrice) : o.type}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="label">{o.status.replace(/_/g, " ")}</span>
                  {o.filledQty > 0 && (
                    <span className="tnum text-[10px] text-accent">
                      {(filledFrac * 100).toFixed(0)}% filled
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleCancel(o.id)}
                disabled={canceling === o.id}
                className="rounded border border-hair-strong px-1.5 py-0.5 text-[11px] text-dim transition-colors hover:border-neg/50 hover:text-neg disabled:opacity-40"
              >
                {canceling === o.id ? "…" : "Cancel"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
