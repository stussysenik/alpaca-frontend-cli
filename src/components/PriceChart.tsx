"use client";

/*
 * The chart is the one component with real lifecycle complexity, so it owns it
 * fully and exposes a dumb prop interface. Imperative library (lightweight-charts)
 * wrapped behind a declarative React boundary:
 *  - create the chart once per mount,
 *  - push data on every `bars` change,
 *  - keep it sized with a ResizeObserver,
 *  - tear it down on unmount.
 * This is the canonical "imperative library inside React" pattern a trading
 * frontend engineer writes constantly.
 */
import {
  CandlestickSeries,
  ColorType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { Bar } from "@/lib/types";

const TIMEFRAMES = ["1Min", "5Min", "15Min", "1Hour", "1Day"];

export function PriceChart({
  symbol,
  bars,
  timeframe,
  onTimeframe,
  loading,
}: {
  symbol: string | null;
  bars: Bar[];
  timeframe: string;
  onTimeframe: (tf: string) => void;
  loading: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  // Create once.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#60606a",
        fontFamily: "var(--font-geist-mono)",
        attributionLogo: false,
      },
      // Tufte: drop the gridlines to near-invisible. The data is the ink.
      grid: {
        vertLines: { color: "rgba(0,0,0,0.04)" },
        horzLines: { color: "rgba(0,0,0,0.04)" },
      },
      rightPriceScale: { borderColor: "#d0d0da" },
      timeScale: { borderColor: "#d0d0da", timeVisible: true, secondsVisible: false },
      crosshair: { mode: 0 },
      autoSize: true,
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#1a7042",
      downColor: "#c21a0a",
      borderUpColor: "#1a7042",
      borderDownColor: "#c21a0a",
      wickUpColor: "#1a7042",
      wickDownColor: "#c21a0a",
    });

    chartRef.current = chart;
    seriesRef.current = series;

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Push data on change.
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    series.setData(
      bars.map((b) => ({
        time: b.time as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      })),
    );
    chartRef.current?.timeScale().fitContent();
  }, [bars]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-hair px-3 py-2">
        <div className="flex items-baseline gap-2">
          <span className="tnum text-sm font-semibold text-ink">{symbol ?? "—"}</span>
          {loading && <span className="label">loading…</span>}
        </div>
        <div className="flex gap-1">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              onClick={() => onTimeframe(tf)}
              className={`rounded px-1.5 py-0.5 text-[11px] tnum transition-colors ${
                tf === timeframe ? "bg-panel-2 text-ink" : "text-dim hover:text-muted"
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        {symbol == null && (
          <div className="absolute inset-0 grid place-items-center text-sm text-dim">
            Select a position to chart it
          </div>
        )}
        <div ref={containerRef} className="absolute inset-0" />
      </div>
    </div>
  );
}
