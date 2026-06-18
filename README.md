# Terminal — an Alpaca trading desk

A dense, real-time trading dashboard for [Alpaca](https://alpaca.markets), built to be
both a usable day-trading tool **and** a teaching artifact for what frontend
engineering for trading actually involves.

Stack, deliberately boring so it ships and stays alive:
**Next.js + TypeScript + Tailwind v4 + lightweight-charts + SWR**, talking to
Alpaca's official SDK server-side. No Rust, no OCaml, no Gleam, no bespoke
realtime server — see [Why this stack](#why-this-stack).

---

## Run it

```bash
cp .env.local.example .env.local   # then paste your Alpaca paper keys
pnpm dev                           # http://localhost:3000
```

Get **paper** keys (fake money, identical API) at
<https://app.alpaca.markets/paper/dashboard/overview> → *View API Keys*.

The app defaults to **paper**. To trade real money, set `ALPACA_ENV=live` and use
your live keys. The confirm screen turns red when you're live, on purpose.

---

## The real problems a trading frontend solves — and where each lives here

This is the part worth studying. None of it is about nanoseconds; all of it is
about **state honesty under uncertainty**.

| Problem | What makes it hard | Where it lives |
|---|---|---|
| **1. Near-real-time data** | Streams desync; a dropped frame leaves stale truth on screen. We poll on a fixed cadence instead — a person can't tell 1.5s from live, and polling can't silently desync. | `lib/client.ts` (`useSnapshot`, SWR) |
| **2. Order lifecycle as a state machine** | An order is `working → partial_fill → filled / canceled`. The UI must reason about "is this still working?" — the XState instinct, typed. | `OrderPhase` in `lib/types.ts`, `phaseOf()` in `lib/alpaca.ts`, `OrdersList.tsx` |
| **3. Money-math correctness** | Floats lie; Alpaca returns strings; a misread figure loses money. Parse once at the boundary, format with explicit signs and tabular numerals. | `lib/format.ts`, mappers in `lib/alpaca.ts` |
| **4. Staleness honesty** | The worst bug is showing stale data as live. A ticking clock + connection dot tell the trader the truth. | `AccountBar.tsx`, `connection` in `page.tsx` |
| **5. Fail-safe order entry** | Fat-fingers and double-clicks. Two-step confirm + server-side guards + a per-submit idempotency key (`client_order_id`) so a retry can't double-buy. | `OrderTicket.tsx`, guards in `api/orders/route.ts` |
| **6. Dense display under load** | A trader scans, doesn't read. Tufte: hairlines, tabular numerals, color reserved strictly for P&L sign. | `globals.css`, `components/ui.tsx` |
| **7. Imperative libs inside React** | Charts are imperative; React is declarative. Wrap the lifecycle once, expose dumb props. | `PriceChart.tsx` |

## Architecture

```
Browser (Client Components)         Server (Route Handlers)        Alpaca
─────────────────────────────       ───────────────────────        ──────
page.tsx  ── useSnapshot ──▶  GET  /api/snapshot ──┐
          ── useBars     ──▶  GET  /api/bars       ├─ getAlpaca() ─▶ REST API
OrderTicket ─ submitOrder ─▶  POST /api/orders     │   (keys here,
PositionsTable ─ close ────▶  DELETE /api/positions┘    never in browser)
```

Keys live **server-side only**. The browser never holds an Alpaca credential —
it only ever talks to same-origin `/api/*`. This is non-negotiable: a
browser-exposed key drains the account.

## Why this stack

- **Why not Rust/OCaml/Gleam for "speed":** the latency floor is the 20–80ms
  internet round-trip to Alpaca, ~10⁷× slower than anything your client language
  touches. A faster client optimizes a layer that is already free. The cost of
  those languages is the *ecosystem* — no Alpaca SDK, no React, no chart lib.
- **Why not a Phoenix/Convex realtime backend:** Alpaca *is* the realtime
  backend. A second runtime only earns its keep when many users fan out one
  market stream. Revisit at multi-tenant scale.
- **Why poll, not websocket, for v1:** desk state changes on human timescales;
  polling is simpler and cannot silently desync. Live quote streaming is an
  additive later layer, not a prerequisite.

## What's intentionally not here yet

Honest scope line so nothing reads as "done" that isn't:

- Live websocket quote/trade streaming (the chart polls bars on a 15s interval).
- Order modification (cancel + re-submit only).
- Multi-leg / bracket / stop orders (market + limit only).
- Auth — this is a single-operator local desk, not multi-tenant.
