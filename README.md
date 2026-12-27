# Operra Trading

A browser-only React/TypeScript workstation for daily research and manually stepped paper execution. No broker, backend, telemetry or scheduled jobs.

## Run and verify

Use Node 24 and npm. Run `npm ci --ignore-scripts`, `npm test`, `npm run build` and `npm run dev`. For the Chrome integration check, run `node smoke.mjs` with the dev server on localhost port 5192 or set URL to the preview origin. It calls public endpoints, needs Chrome and an internet connection, and saves desktop.png and mobile.png locally. Quotas and provider availability can affect results.

For GitHub Pages, publish the **contents of dist** from a dedicated release branch at its root with an empty .nojekyll or upload dist as a Pages artifact. Switch the publishing source before merging into main. Serving the TypeScript source directly will break the site. Keep the previous main revision for rollback.

## Data and storage

- [Coinbase Exchange](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles) supplies daily USD pairs. The current UTC candle is excluded using the device clock. [Alpha Vantage](https://www.alphavantage.co/documentation/) supplies daily raw prices, overview, annual statements and quarterly EPS. Try IBM with the public demo. Other symbols depend on provider coverage and key entitlements. Requests go directly to the provider. The optional key stays in the password field and is sent in the provider URL. Avoid shared devices and sensitive keys.
- Load creates a frozen local snapshot. No background refresh. Requests have a 15 second timeout and share a per-tab cooldown of 2.5 seconds, extended to one minute on HTTP 429. Failed loads leave existing sessions available. Check usage and redistribution permissions before a public launch.
- Import 30–5000 unique ISO dates with the unquoted header Date,Open,High,Low,Close,Volume. Omit the volume column entirely when unavailable. Use positive USD daily bars. No split, dividend, FX, timezone or holiday adjustments. The system cannot verify user CSV provenance.
- Browser storage is origin-specific. The original operra-v1 simulation stays untouched and can be exported from Data on the same origin. Its random prices and positions are excluded. The new operra-trading-v2 store is local, quota limited and unencrypted. Use one tab. A revision check can catch stale tabs but cannot lock concurrent writes. Export bars and activity before clearing browser data. No full account restore yet.

## Execution and research assumptions

Each portfolio starts with $100,000, one security and whole units. Replay starts about 70% through the snapshot. Markets, Strategy lab and company reports can reveal later information. Manual replay is not blinded. Stop and trailing triggers use completed closes, with trailing distance in percent from the highest observed close. Conditional orders wait for a qualifying slipped open. Take-profit is a sell limit. No intraday path assumptions. Costs use fill-time settings, adverse cent rounding and a flat fee. Cash is checked FIFO at execution. Sells reserve units, buys do not reserve cash. Prior reported daily volume caps aggregate fills when available. This is a coarse liquidity proxy. No partial fills, shorting or margin. Average cost includes entry fees. A bot halt leaves exposure open and cannot prevent gap losses. Each click runs at most one bot decision. Continuous operation would require durable scheduling, atomic state, unique decision IDs and monitoring.

Chart studies use 14 bars, simple-window RSI and true range, EMA seeded with the first close, MACD 12 minus 26, two population deviations for bands, and cumulative typical-price VWAP across loaded daily bars. Drawings are temporary. Comparison rebases a second series at the first shared close. Correlation matches return end dates, which can span different intervals across markets.

The lab uses fully invested fractional exposure or cash with a 0.1% haircut per side and no interest. Trend follows the simple average, momentum uses positive trailing change, reversion buys below the lower band until the mean, RSI enters below 30 and exits at 55, breakout enters above prior closing highs and exits below the mean. Signals precede fills. The benchmark buys the first evaluation open without costs. The last holding is marked without liquidation. Only closed trades count toward win rate, average and profit factor. Risk ratios use zero target, population deviation and downside RMS. Annualization assumes 365 Coinbase sessions or 252 otherwise. Optimization ranks five lookbacks on training return. Three expanding folds start flat. The seeded bootstrap resamples strategy returns independently and loses serial dependence. Repeated tuning, small samples, missing dates and survivorship can bias results. No performance guarantees.

## Scope

No live feed, news, macro feeds, universal instrument directory, native forex or commodity adapters, multi-asset ledger, sector attribution, rebalancing, custom strategy language or unattended workers. Company metrics are separate from DCF assumptions. Provider values are not independently audited.

TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/ · Apache 2.0. Dependency notices ship in public.

