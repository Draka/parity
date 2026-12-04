# Parity

A peg monitor for 12 Solana assets (USDC, USDT, PYUSD, USDe, EURC, cbBTC, WBTC, JitoSOL, mSOL, bSOL, JupSOL, INF), built for the CoinGecko x Solana Long Tail hackathon (Analytics track).

Every hour it compares each token's pool price (CoinGecko onchain data) with what the token can be redeemed for (the dollar, the euro, bitcoin, or the SOL inside its stake pool, read from the chain). A gap only becomes an event when a published rule says so. Read `PRODUCT.md`, `DESIGN.md` and `/method` for the rule, its calibration and its limits.

## Run it

```
npm install
PARITY_FIXTURES=1 npm run dev     # offline, sample figures, no key needed
```

Open http://localhost:5640. Live data:

```
echo "COINGECKO_API_KEY=your_key" > .env     # optional: SOLANA_RPC_URL=...
npm run dev
```

On a cold start the server expands the committed snapshot (`src/lib/server/snapshot/bundle.json`) and fetches only the newer hours: 32 CoinGecko calls for all 12 assets (a full backfill is 111), at most 4 for a single asset page. If CoinGecko fails, the committed snapshot answers and the site shows a stale banner with its time.

## Routes

- `/` assets, `/asset/[symbol]`, `/events`, `/embed`, `/method`
- `/badge/[symbol].svg?size=inline|card&theme=light|dark`, `/chart/[symbol].svg?days=7|30|90&theme=`
- `/api/assets`, `/api/asset/[symbol]`, `/api/events`, `/feed.json`, `/feed.xml` (see `docs/DATA.md`)

English and Spanish (cookie, then browser language).

## Checks

```
npm run check    # svelte-check
npm test         # engine, API, cold start, i18n
npm run build
node tests/look.mjs /asset/jitosol jitosol 1440   # screenshots in tests/screenshots (dev server running)
npm run snapshot # refresh the committed snapshot (about 115 calls, needs the key)
```

Not financial advice. Read-only.
