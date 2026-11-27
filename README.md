# alpaca-frontend-cli

A dense Alpaca trading desk that makes data staleness visible on screen.

**Reviewed 2026-11-27** · 2026-06-18 → 2026-08-20 · 2 commits

- **What it is** — Next.js dashboard with order ticket, positions, chart, and Alpaca SDK calls behind same-origin routes
- **Focus** — State honesty when an order can be working, partially filled, filled, or canceled
- **Learning outcome** — Read a trading UI's state machine and fail-safe order entry without a brokerage key in the browser
- **Innovation** — Fixed-cadence polling replaces websockets: a person cannot tell 1.5s from live, and a dropped frame cannot leave stale truth on screen
- **Build** — 63 days, 2 commits

## Screenshots / evidence

No captured visual surface — the desk was verified by build, not screenshotted; `public/*.svg` are Next.js defaults

## Run

```bash
cp .env.local.example .env.local   # then paste your Alpaca paper keys
pnpm dev                           # http://localhost:3000
```

## Details

- Paper by default; `ALPACA_ENV=live` turns the confirm screen red on purpose
- A per-submit `client_order_id` makes a retry incapable of double-buying
- Keys stay server-side in route handlers; the browser only ever calls `/api/*`
