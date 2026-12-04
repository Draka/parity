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

On a cold start the server expands the committed snapshot (`src/lib/server/snapshot/bundle.json`) and fetches only the newer hours: 32 CoinGecko calls for the history of all 12 assets (27 pools, 3 reference prices, 2 off-chain charts; a full backfill is 111), plus 2 for the live table (`pools/multi` and `simple/price`), so 32 + 2 in total. Every page, the API, the badges and the feeds then read that one computation for 10 minutes, so an asset page costs nothing more, and its rank, LST episodes and USD-anchor note are the same as on the home page. (Computing one asset on its own would cost 4 to 6 calls + 2, but its cross-asset context would be wrong, so the server doesn't.)

If CoinGecko fails or is too slow, the committed raw snapshot (`bundle.json` and `live.json`) is computed by the same engine and served, every reading labelled stale with its age, and the site shows a banner with the cause. If only a free source fails (Solana RPC, Jito, Marinade), only the figures that need it are missing, with a note.

## Hours at par

The ranking on the home page is **hours at par**: the share of measured hours (hours with a pool consensus), over the last 30 and 90 days, in which the gap to what the asset is redeemable for was under 0.10 %, the Par zone, decided on the value as displayed (a gap shown as "−0.10 %" is Drift). One decimal, rounded down, so 99.96 % reads 99.9 %, never 100 %. The 95th-percentile absolute gap sits beside it and breaks ties. bSOL, JupSOL and INF carry `est.`: their fair-value history is a back-projection. USDC and USDT are not ranked: on chain they are one pair, a relative basis, not two pegs. Assets measured in under 30 % of the hours are not ranked.

## Routes

- `/` assets, `/asset/[symbol]`, `/events`, `/embed`, `/method`
- `/badge/[symbol].svg?size=inline|card&theme=light|dark`, `/chart/[symbol].svg?days=7|30|90&theme=`
- `/api/assets`, `/api/asset/[symbol]`, `/api/events`, `/feed.json`, `/feed.xml` (see `docs/DATA.md`)

English and Spanish (cookie, then browser language).

## Checks

```
npm run check    # svelte-check (safe with the dev server running)
npm test         # engine, API, cold start, i18n
npm run build
node tests/look.mjs /asset/jitosol jitosol 1440   # screenshots in tests/screenshots (dev server running)
npm run snapshot # refresh the committed snapshot (about 115 calls, needs the key)
```

Not financial advice. Read-only.
