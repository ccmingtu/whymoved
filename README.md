# WhyMoved — Solana Token Move Explainer & Risk Check

An AI agent that answers the two questions every Solana trader asks about a token that just moved: **why did it move, and is it safe to touch?**

Give it a Solana mint address (or a symbol). It pulls live market data from the **CoinGecko API**, reads the token's mint account and holder distribution directly from **Solana RPC**, and produces a structured report:

1. **What happened** — price/volume move attribution: volume vs its 30-day median, where today's move ranks in the token's own daily-move distribution, and relative strength vs SOL as the market benchmark. Verdicts like *volume-backed breakout*, *thin-volume move (fragile)*, or *mostly following the market*.
2. **Onchain risk check** — mint authority (can supply be inflated?), freeze authority, top-holder concentration, DEX liquidity vs market cap.
3. **Risk flags** — red/orange/green, each traceable to a live API response. No estimated numbers, no buy/sell advice.

## Run it (one command)

```bash
npm run demo        # runs the full pipeline on BONK and prints the report
node src/index.js <solana-mint-address>
node src/index.js <symbol>            # e.g. bonk, jup, wif
```

Requires Node ≥ 20. Zero npm dependencies — only built-in `fetch`.

Optional env vars (`.env.example`): `COINGECKO_API_KEY` (Demo/Analyst key raises rate limits and unlocks onchain pool data), `SOLANA_RPC_URL` (defaults to public endpoints with automatic failover).

## Screenshots

From live runs on 2026-12-04 (the same runs shown in the demo video; full text reports are in `docs/reports/`).

**BONK — move attribution:** −1.41% while SOL rose 3.88%, volume 1.24× its 30-day median, 30th-percentile move → "No unusual move detected".

![BONK move attribution](docs/screenshots/bonk-attribution.png)

**BONK — onchain risk check:** authorities revoked, but top-10 accounts hold 40.7% and DEX liquidity is only 0.8% of market cap (red flag).

![BONK onchain risk flags](docs/screenshots/bonk-risk-flags.png)

**KLED ($12.1M) — a real mover:** +36.13% on 2.13× median volume, 100th-percentile move → "Volume-backed breakout", liquidity still flagged at 3.6%.

![KLED volume-backed breakout](docs/screenshots/kled-breakout.png)

## How CoinGecko API is used

- `coins/solana/contract/{mint}` resolves a mint address to a coin.
- `coins/markets` provides price, market cap, volume, 24h/7d/30d changes (token + SOL benchmark in one call).
- `coins/{id}/market_chart` (30d) feeds the anomaly detector: volume-multiple vs median and the daily-move percentile.
- `onchain/networks/solana/tokens/{mint}` adds DEX liquidity for the liquidity/market-cap risk ratio.

## How Solana is used

Read-only JSON-RPC against mainnet: `getAccountInfo` (parsed SPL mint: mint/freeze authorities, supply), `getTokenLargestAccounts` + `getTokenSupply` (holder concentration). No keys, no transactions — the agent never touches funds.

## Method & limits

Attribution is rule-based over the four signals above; thresholds are documented in `src/analyze.js`. Pool accounts count as holders, so concentration is an upper bound. Keyless CoinGecko access is rate-limited; onchain pool data needs an API key and is skipped (labeled, never fabricated) when unavailable. This tool presents data and risk flags only — not financial advice.

## Attribution

Market data by [CoinGecko](https://www.coingecko.com). Built for the Superteam × CoinGecko **Long Tail** hackathon (AI Agents track), December 2026. Code was built with AI assistance (Muse) under the entrant's direction; all reported figures come from live API responses at runtime.
