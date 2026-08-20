"use client";

/*
 * The top strip: the four or five numbers a trader glances at between actions.
 * Today's P&L is the headline — derived from equity vs. yesterday's close
 * (last_equity), because that is what "up or down today" actually means.
 */
import type { Account } from "@/lib/types";
import { ago, dirColor, signedPct, signedUsd, usd } from "@/lib/format";
import { Dot, EnvBadge, Stat } from "./ui";

export function AccountBar({
  account,
  env,
  asOf,
  nowMs,
  connection,
}: {
  account: Account;
  env: "paper" | "live" | "demo";
  asOf: string;
  nowMs: number;
  connection: "live" | "stale" | "down";
}) {
  const todayPL = account.equity - account.lastEquity;
  const todayPLPct = account.lastEquity ? (account.equity / account.lastEquity - 1) * 100 : 0;

  return (
    <header className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-md border border-hair bg-panel px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold tracking-tight text-ink">Terminal</span>
        <EnvBadge env={env} />
      </div>

      <Stat label="Equity" value={usd(account.equity)} />
      <Stat
        label="Today P&L"
        value={signedUsd(todayPL)}
        sub={signedPct(todayPLPct)}
        valueClass={dirColor(todayPL)}
      />
      <Stat label="Buying Power" value={usd(account.buyingPower)} />
      <Stat label="Cash" value={usd(account.cash)} />
      <Stat
        label="Day Trades"
        value={`${account.daytradeCount}/3`}
        sub={account.patternDayTrader ? "PDT" : undefined}
        valueClass={account.daytradeCount >= 3 ? "text-neg" : "text-ink"}
      />

      <div className="ml-auto flex items-center gap-2 text-xs text-muted">
        <Dot tone={connection} />
        <span className="tnum">
          {connection === "down" ? "disconnected" : `updated ${ago(asOf, nowMs)}`}
        </span>
      </div>
    </header>
  );
}
