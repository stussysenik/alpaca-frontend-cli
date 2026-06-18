"use client";

/*
 * The positions blotter. Dense, right-aligned figures, one accent color for the
 * selected row, color reserved strictly for P&L sign. Clicking a row selects the
 * symbol (drives the chart + prefills the ticket) — the central interaction of
 * the desk.
 */
import { useState } from "react";
import type { Position } from "@/lib/types";
import { dirColor, qty as fmtQty, signedPct, signedUsd, usd } from "@/lib/format";
import { closePosition } from "@/lib/client";

export function PositionsTable({
  positions,
  selected,
  onSelect,
  onMutate,
}: {
  positions: Position[];
  selected: string | null;
  onSelect: (symbol: string) => void;
  onMutate: () => void;
}) {
  const [closing, setClosing] = useState<string | null>(null);

  async function handleClose(symbol: string) {
    if (!confirm(`Close entire ${symbol} position at market?`)) return;
    setClosing(symbol);
    try {
      await closePosition(symbol);
      onMutate();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Close failed");
    } finally {
      setClosing(null);
    }
  }

  if (positions.length === 0) {
    return <div className="grid flex-1 place-items-center text-sm text-dim">No open positions</div>;
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="sticky top-0 bg-panel-2">
          <tr className="label">
            <th className="px-3 py-1.5 text-left font-normal">Symbol</th>
            <th className="px-3 py-1.5 text-right font-normal">Qty</th>
            <th className="px-3 py-1.5 text-right font-normal">Avg</th>
            <th className="px-3 py-1.5 text-right font-normal">Last</th>
            <th className="px-3 py-1.5 text-right font-normal">Mkt Value</th>
            <th className="px-3 py-1.5 text-right font-normal">Unreal P&L</th>
            <th className="px-3 py-1.5 text-right font-normal">%</th>
            <th className="px-3 py-1.5" />
          </tr>
        </thead>
        <tbody>
          {positions.map((p) => {
            const isSel = p.symbol === selected;
            return (
              <tr
                key={p.symbol}
                onClick={() => onSelect(p.symbol)}
                className={`cursor-pointer border-b border-hair/60 transition-colors ${
                  isSel ? "bg-accent/10" : "hover:bg-panel-2"
                }`}
              >
                <td className="px-3 py-1.5">
                  <span className="font-medium text-ink">{p.symbol}</span>
                  {p.side === "short" && <span className="ml-1 text-[10px] text-neg">SHORT</span>}
                </td>
                <td className="tnum px-3 py-1.5 text-right text-muted">{fmtQty(p.qty)}</td>
                <td className="tnum px-3 py-1.5 text-right text-muted">{usd(p.avgEntry)}</td>
                <td className="tnum px-3 py-1.5 text-right text-ink">{usd(p.current)}</td>
                <td className="tnum px-3 py-1.5 text-right text-ink">{usd(p.marketValue)}</td>
                <td className={`tnum px-3 py-1.5 text-right ${dirColor(p.unrealizedPL)}`}>
                  {signedUsd(p.unrealizedPL)}
                </td>
                <td className={`tnum px-3 py-1.5 text-right ${dirColor(p.unrealizedPLPct)}`}>
                  {signedPct(p.unrealizedPLPct)}
                </td>
                <td className="px-3 py-1.5 text-right">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClose(p.symbol);
                    }}
                    disabled={closing === p.symbol}
                    className="rounded border border-hair-strong px-1.5 py-0.5 text-[11px] text-dim transition-colors hover:border-neg/50 hover:text-neg disabled:opacity-40"
                  >
                    {closing === p.symbol ? "…" : "Close"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
