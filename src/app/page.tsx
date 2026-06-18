"use client";

/*
 * The desk. Composition only — every hard problem lives in a child or a lib:
 *  - data + polling .................. useSnapshot / useBars  (lib/client)
 *  - money math + formatting ......... lib/format
 *  - order safety .................... OrderTicket
 *  - imperative chart lifecycle ...... PriceChart
 * This file's only job is layout and the single piece of shared UI state: which
 * symbol is selected.
 */
import { useEffect, useMemo, useState } from "react";
import { useBars, useSnapshot } from "@/lib/client";
import { AccountBar } from "@/components/AccountBar";
import { OrdersList } from "@/components/OrdersList";
import { OrderTicket } from "@/components/OrderTicket";
import { PositionsTable } from "@/components/PositionsTable";
import { PriceChart } from "@/components/PriceChart";
import { Panel } from "@/components/ui";

export default function Desk() {
  const { data: snap, error, isLoading, mutate } = useSnapshot();
  const [selected, setSelected] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState("5Min");
  const [nowMs, setNowMs] = useState(0);

  // A ticking clock drives the "updated Ns ago" staleness readout honestly.
  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Auto-select the first position so the chart isn't empty on load.
  useEffect(() => {
    if (!selected && snap?.positions.length) setSelected(snap.positions[0].symbol);
  }, [snap, selected]);

  const { data: barsData, isLoading: barsLoading } = useBars(selected, timeframe);

  const lastPrice = useMemo(
    () => snap?.positions.find((p) => p.symbol === selected)?.current,
    [snap, selected],
  );

  // Connection health: down on error, stale if the last good poll is old.
  const connection: "live" | "stale" | "down" = error
    ? "down"
    : snap && nowMs - new Date(snap.asOf).getTime() > 5000
      ? "stale"
      : "live";

  if (error && !snap) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <div className="max-w-md rounded-md border border-neg/40 bg-neg/5 p-6 text-center">
          <h1 className="mb-2 text-sm font-semibold text-neg">Can&apos;t reach Alpaca</h1>
          <p className="text-sm text-muted">{(error as Error).message}</p>
          <p className="mt-3 text-xs text-dim">
            Copy <code className="text-ink">.env.local.example</code> to{" "}
            <code className="text-ink">.env.local</code>, add your keys, and restart.
          </p>
        </div>
      </main>
    );
  }

  if (isLoading || !snap) {
    return (
      <main className="grid min-h-screen place-items-center text-sm text-dim">
        Connecting to Alpaca…
      </main>
    );
  }

  return (
    <main className="flex h-screen flex-col gap-3 p-3">
      <AccountBar
        account={snap.account}
        env={snap.env}
        asOf={snap.asOf}
        nowMs={nowMs}
        connection={connection}
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[1fr_340px]">
        {/* Left column: chart over blotter. */}
        <div className="grid min-h-0 grid-rows-[1.4fr_1fr] gap-3">
          <Panel className="min-h-0">
            <PriceChart
              symbol={selected}
              bars={barsData?.bars ?? []}
              timeframe={timeframe}
              onTimeframe={setTimeframe}
              loading={barsLoading}
            />
          </Panel>
          <Panel title={`Positions · ${snap.positions.length}`} className="min-h-0">
            <PositionsTable
              positions={snap.positions}
              selected={selected}
              onSelect={setSelected}
              onMutate={mutate}
            />
          </Panel>
        </div>

        {/* Right column: ticket over working orders. */}
        <div className="grid min-h-0 grid-rows-[auto_1fr] gap-3">
          <Panel title="Order Ticket">
            <OrderTicket
              symbol={selected}
              lastPrice={lastPrice}
              env={snap.env}
              onPlaced={mutate}
            />
          </Panel>
          <Panel title={`Working Orders · ${snap.orders.length}`} className="min-h-0">
            <OrdersList orders={snap.orders} onMutate={mutate} />
          </Panel>
        </div>
      </div>
    </main>
  );
}
