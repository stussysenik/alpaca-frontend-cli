/*
 * Atomic views — the smallest reusable pieces. Everything else composes these.
 * They encode the Tufte rules so individual screens don't have to remember them:
 * hairline borders, quiet labels, tabular numerals, color only where it means
 * something.
 */
import type { ReactNode } from "react";

export function Panel({
  title,
  right,
  children,
  className = "",
}: {
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex min-h-0 flex-col rounded-md border border-hair bg-panel ${className}`}
    >
      {title && (
        <header className="flex items-center justify-between border-b border-hair px-3 py-2">
          <h2 className="label">{title}</h2>
          {right}
        </header>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

/** A single figure with its quiet label. The unit of a Tufte dashboard. */
export function Stat({
  label,
  value,
  sub,
  valueClass = "text-ink",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="label">{label}</span>
      <span className={`tnum text-lg leading-none ${valueClass}`}>{value}</span>
      {sub != null && <span className="tnum text-xs text-muted">{sub}</span>}
    </div>
  );
}

/** Connection / liveness dot. Honesty about staleness is a first-class concern. */
export function Dot({ tone }: { tone: "live" | "stale" | "down" }) {
  const color = tone === "live" ? "bg-pos" : tone === "stale" ? "bg-accent" : "bg-neg";
  return (
    <span className="relative inline-flex h-2 w-2">
      {tone === "live" && (
        <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${color} opacity-60`} />
      )}
      <span className={`relative inline-flex h-2 w-2 rounded-full ${color}`} />
    </span>
  );
}

/** Env badge — paper is calm, live is loud on purpose, demo is purple. */
export function EnvBadge({ env }: { env: "paper" | "live" | "demo" }) {
  if (env === "live") {
    return (
      <span className="rounded border border-neg/50 bg-neg/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-widest text-neg">
        LIVE · REAL MONEY
      </span>
    );
  }
  if (env === "demo") {
    return (
      <span className="rounded border border-accent/50 bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-widest text-accent">
        DEMO · NO KEYS
      </span>
    );
  }
  return (
    <span className="rounded border border-hair-strong px-1.5 py-0.5 text-[10px] font-semibold tracking-widest text-muted">
      PAPER
    </span>
  );
}

export function Button({
  children,
  onClick,
  variant = "ghost",
  disabled,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "ghost" | "buy" | "sell" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const styles: Record<string, string> = {
    ghost: "border-hair-strong text-ink hover:bg-panel-2",
    buy: "border-pos/40 bg-pos/10 text-pos hover:bg-pos/20",
    sell: "border-neg/40 bg-neg/10 text-neg hover:bg-neg/20",
    danger: "border-neg/50 text-neg hover:bg-neg/10",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded border px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
