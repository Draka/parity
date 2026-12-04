# Parity

**Is it worth what it says? A peg monitor for 12 Solana tokens, measured against what each one is actually redeemable for.**

Most peg trackers put a price next to 1.00. Parity checks each token against its own promise: the dollar, the euro,
bitcoin, or, for liquid-staked SOL, the SOL inside the stake pool, read from the chain. A gap becomes an event only
when a published rule says so, so single-trade wicks do not count and near misses are listed with the reason they
failed. Tokens are ranked by hours at par, and every asset has a badge, a chart and a feed entry that writers can
embed.

Built for the CoinGecko × Solana **Long Tail** hackathon (Analytics, Data & Media).

- **Live demo:** https://parity-six-eta.vercel.app
- **Video (≤ 3 min):** https://youtu.be/tVSyEUsTkaM

![The home page: the ranking by hours at par and all 12 tokens on one scale](docs/home.png)

The 12 assets and what each is measured against:

| Group | Assets | Reference |
|---|---|---|
| USD stables | USDC, USDT, PYUSD, USDe | USDC at par. USDC and USDT can only be measured against each other on chain, so they show as one pair, with CoinGecko's off-chain USD price beside it |
| EUR stable | EURC | EUR, from CoinGecko's BTC/USD and BTC/EUR prices |
| Wrapped BTC | cbBTC, WBTC | BTC, from CoinGecko's hourly BTC price |
| Liquid-staked SOL | JitoSOL, mSOL, bSOL, JupSOL, INF | The SOL each token is redeemable for, read from its stake pool (or pool-state) account |

## What it does

- **Home (`/`).** A ranking of all 12 by *hours at par*, the share of measured hours in the last 30 and 90 days in
  which the gap to the reference was under 0.10 %. Under it, all 12 right now on one scale with named zones (Par,
  Drift, Strain, Break), and a one-line status: how many are at par, whether any event is open, and when the last
  one was.
- **Asset page (`/asset/jitosol`).** The live gap and the sum behind it (market price, fair value, SOL price), the
  gap over time with events marked and the rule's normal band, market price against on-chain fair value for the
  staked tokens, the hand-picked pools used, on-chain supply, and every figure with its source and its age.
- **Events (`/events`).** Every event found by the rule in the last 90 days, the rule itself in plain words, and a
  second table of **near misses**: hours that moved past the threshold but failed a condition, each with the
  condition that failed ("1 h past its normal; needs 2").
- **Method (`/method`).** The rule with its numbers, how it was calibrated, the pools, the fair-value sources, what
  the data cannot claim.
- **Embed (`/embed`).** SVG badges and charts to copy as HTML or Markdown, in light and dark, and the feed links.
- **API and feeds.** JSON for assets, one asset and events; an event feed as JSON Feed and Atom.

English and Spanish (saved choice, then the browser language), light and dark themes. No wallet, no sign-in.

| One asset | Events and near misses |
|---|---|
| ![JitoSOL: gap to fair value](docs/asset.png) | ![Events, the rule and near misses](docs/events.png) |

## How the numbers are kept honest

- **Pools are picked by hand.** Pool lists sorted by liquidity are polluted by spoofed pools: USDC's top pool by
  reserve is a MONERO/USDC pool at "$8.1B", and there are "USDT / USDT" pools at $6B. Parity never selects by
  liquidity. `src/lib/peg/registry.js` holds 27 hand-picked pools, chosen by pair, dex and real volume, and each asset
  page lists the ones it uses. Volume only decides whether an hour counts.
- **Median of pool closes, never wicks.** The reading of an hour is the median of the pools' hourly *closes*. Single-trade
  lows and highs are routine (on the USDC/USDT pools, 2,623 of 4,438 hours had a wick 25 bp or more from par, against
  805 hours with a close that far). The median is plain, not volume-weighted: one pool with 60 % of an hour's volume
  closed cbBTC 452 bp off while three others sat within 5 bp. A pool-hour needs $250 of volume (a lone pool needs
  $1,000), and prints more than 1,000 bp from the reference are dropped.
- **Rule v1 is calibrated, not validated.** Per asset, an hour qualifies when its median gap is at least **T** from the
  asset's own median of the previous 168 hours (flagged hours excluded, at least 24 points) and at least two pools
  (or all of them, if fewer) agree on the side. An event needs **D** qualifying hours of one sign, no more than 3 hours apart.

  | Class | T | D |
  |---|---|---|
  | USD stables, JitoSOL, mSOL, bSOL, JupSOL | 15 bp | 2 h |
  | INF | 25 bp | 2 h |
  | cbBTC, WBTC | 50 bp | 2 h |
  | EURC | 40 bp | 8 h |

  Severity is the peak against T: under 2×, minor event; 2× to 5×, depeg; above 5× or above 100 bp, major. It was
  tuned on 185 days of hourly data (2026-06-02 to 2026-12-04), which found 11 distinct events across the 12 assets.
  The window was calm, EURC's 8 hours are tuned to a single event, and a USDC/USDT-class depeg is far outside
  anything tested. The page says "calibrated", not "validated". Details and the sensitivity table are in
  `docs/DATA.md` section 3.
- **Near misses are shown.** Everything that moved past T and did not become an event is listed with one reason: too
  short, pools disagree, below the volume floor, a lone pool under its floor, or a run of thin hours.
- **Measured and estimated look different.** The fair-value history of JitoSOL (daily since 2023) and mSOL (any day of
  the last year) is exact. For bSOL, JupSOL and INF no history exists, so it is back-projected from today's exact
  rate at a constant growth rate and carries `est.` everywhere (the measured error on mSOL is about 3 bp on average
  and 7 bp at most over 90 days). Hours with no consensus are unknown, never carried forward. Assets measured in
  under 30 % of the hours are not ranked.
- **Off-chain prices never create events.** CoinGecko's own coin prices glitch (mSOL showed -10 % on 2026-06-28 while
  every pool said -15 bp), so they are used only as a sanity anchor beside USDC and USDT, and as the EUR and BTC
  reference.
- **Stale is labelled, not hidden.** A reading is stale when it is more than 2 hours past its hour's close, and that is
  decided when the response is served, not when it was computed. Badges, charts, the API and the feeds all say
  "stale" with the age.
- **Snapshot fallback.** If CoinGecko fails or takes longer than 45 s, the server computes the pages from a committed
  raw snapshot (`src/lib/server/snapshot/`) with the same engine and shows a banner naming the cause. If only a free
  source fails (Solana RPC, Jito, Marinade), only the figures that need it go missing, each with a note.
- **Checked twice.** `docs/REVIEW-numbers.md` is an independent re-implementation of the pipeline compared against the
  app (same hourly series, same events, same near misses) and the list of problems it found; `docs/REVIEW-design.md`
  is the design review. Both end with a Resolution section saying what was fixed and what was left on purpose.

### Hours at par

The share of measured hours (hours with a pool consensus) in the window whose gap was under 0.10 %, decided on the
value as displayed (a gap shown as "−0.10 %" is Drift). One decimal, rounded down, so 99.96 % reads 99.9 %, never
100 %. The ranking uses the 30-day figure and breaks ties with the 95th-percentile absolute gap. USDC and USDT are
not ranked: on chain they are one pair, a relative basis, not two pegs.

## How the CoinGecko API is used

CoinGecko is the source of every market number. The server calls the Pro API at `https://pro-api.coingecko.com/api/v3`
with the key in the `x-cg-pro-api-key` header; the key is never logged, never put in a URL and never sent to the browser.

| Endpoint | What it drives |
|---|---|
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour?currency=token&token={mint}` | The hourly close of each of the 27 reference pools, priced in the partner token, with the hour's volume. `token=` is always sent so the right side of the pair is priced. Paged back 97 days (90 plus a 7-day warm-up) with `before_timestamp` |
| `GET /onchain/networks/solana/pools/multi/{addresses}` | The live table: current pool prices, liquidity and volume of all 27 pools in one call (up to 30 per call) |
| `GET /coins/{bitcoin,solana}/market_chart/range` | Hourly BTC/USD, BTC/EUR and SOL/USD, to turn pool prices into the reference unit (BTC wrappers, EURC and the volume of SOL-quoted pools) |
| `GET /coins/{usd-coin,tether}/market_chart` | The off-chain USD price of USDC and USDT, shown beside their pair reading |
| `GET /simple/price?ids=usd-coin,tether,euro-coin&vs_currencies=usd,eur` | The live off-chain prices beside the USDC/USDT pair and EURC |

**Call budget.** The first request after a cold start expands the committed snapshot and fetches only the hours since
it: one candle call per pool (27), three reference charts (BTC/USD, BTC/EUR, SOL/USD) and two off-chain charts
(USDC, USDT), so **32 calls** for the history of all 12 assets, plus **2** for the live table (`pools/multi` and
`simple/price`): 32 + 2. A full backfill with no usable snapshot (older than 30 days) is 111 calls, which is what
`npm run snapshot` does. Every page, the API, the badges and the feeds then read one shared computation, so an asset
page costs nothing more.

| What | Cache |
|---|---|
| The full computation (all pages, API, badges, feeds) | 10 min |
| Latest 48 candles per pool, and the reference deltas | 10 min |
| Live pool prices and the served live table | 30 s |
| `simple/price` | 60 s |
| Off-chain USDC and USDT charts | 60 min |
| Older candle pages | 6 h |
| Jito and Marinade history | 24 h |
| Solana chain reads | 5 min |

Calls go through a queue (150 ms between calls, 6 in flight), concurrent callers share one in-flight request, and a
429 or 5xx is retried with backoff up to 3 times. Badges and charts are also cached by the CDN (an hour for badges).
A steady day of traffic costs far less than one backfill. The development phase of this project used about 345 calls.

CoinGecko is credited on every page and in every badge and feed. A hard limit: CoinGecko's candles are the only
history. Hourly candles reach back months, but there are no historical liquidity figures (`reserve_in_usd` is
current only), which is why volume of the same hour decides eligibility.

## How Solana is used

For the five liquid-staked tokens, what they are redeemable for is not a price anywhere. Parity reads it from the
chain, with plain JSON-RPC (`getMultipleAccounts`, finalized, and `getTokenSupply`), and decodes the account bytes
itself (`src/lib/peg/fair.js`):

| Token | Account | Rate (SOL per token) |
|---|---|---|
| JitoSOL | SPL stake pool `Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb` | `total_lamports` (u64 LE, offset 258) ÷ `pool_token_supply` (u64 LE, offset 266) |
| bSOL | SPL stake pool `stk9ApL5HeVAwPLr3TLhDXdZS8ptVu7zp6ov8HFDuMi` | same layout, offsets 258 and 266 |
| JupSOL | SPL stake pool `8VpRhuxa7sUUepdY3kQiTmX9rS5vx4WgaXiAnXq4KCtr` | same layout, offsets 258 and 266 |
| mSOL | Marinade state `8szGkuLTAux9XMgZ2vtY39jVSowEcpBfFfD8hXSEqdGC` | `msol_price` (u64 LE, offset 512) ÷ 2^32 |
| INF | Sanctum Infinity pool state `AYhux5gJzCoeoc1PoJ1VxwPDe22RwcvpHviLDD1oCGvW` | `total_sol_value` (u64 LE lamports, offset 0) ÷ INF supply from `getTokenSupply` |

The offsets were found by reading the accounts and checked against the pools' own APIs (the JitoSOL read matches
Jito's published rate to 15 digits; Marinade's to its price endpoint). Stake pools update once per epoch, so a
reading can lag by up to about 2 days of growth, and the page says when it was read.

Also on chain:

- **Token supply.** `getTokenSupply` for all 12 mints, shown as the supply on Solana. For wrapped assets that is the
  Solana-side supply, not the global one.
- **History of the fair rate** comes from two free public APIs, not from the chain: Jito's Kobe API (a daily pool
  history, exact) and Marinade's price endpoint (exact for any day of the last year). The other three tokens are
  estimates (see above). The chain reads (one `getMultipleAccounts` and 12 `getTokenSupply` calls) are cached for 5 minutes, and the RPC endpoint is configurable.
- **The market side is Solana too.** The prices that are compared with the fair value are the closes of Orca, Raydium,
  Meteora, Manifest, byreal and zerofi pools on Solana, as indexed by CoinGecko.

There is **no wallet, no sign-in and no transaction**. Parity does not connect to a wallet, does not ask for a
signature and has no program of its own. It only reads public accounts and supply.

## Embed it and subscribe to it

Every badge names its reference and its time, says "stale" when it is old, and carries its full reading in its
`<title>`, so it stays honest on someone else's page. They are standalone SVGs with no scripts.

```html
<!-- 20 px inline badge, for a sentence or a README -->
<img src="https://<your-host>/badge/jitosol.svg?size=inline" height="20" alt="JitoSOL against its reference, from Parity">

<!-- 300 x 84 card with 30 days of history -->
<img src="https://<your-host>/badge/jitosol.svg?size=card&theme=dark" width="300" height="84" alt="JitoSOL against its reference, from Parity">

<!-- 560 x 244 chart with the zoned scale, events and a legend; days is 7, 30 or 90 -->
<img src="https://<your-host>/chart/jitosol.svg?days=90" width="560" height="244" alt="JitoSOL gap, last 90 days, from Parity">
```

In Markdown: `[![JitoSOL against its reference, from Parity](https://<your-host>/badge/jitosol.svg?size=card)](https://<your-host>/asset/jitosol)`.
The `/embed` page generates these for any asset, with the exact width of the inline badge.

| Endpoint | Returns |
|---|---|
| `/badge/[symbol].svg?size=inline\|card&theme=light\|dark` | A badge |
| `/chart/[symbol].svg?days=7\|30\|90&theme=light\|dark` | A chart |
| `/api/assets` | The live table and the ranking |
| `/api/asset/[symbol]` | One asset: series, events, near misses, pools, fair value (symbol in any case) |
| `/api/events` | Events and near misses |
| `/feed.json` | The events as JSON Feed 1.1 |
| `/feed.xml` | The events as Atom |

Every event has a stable id, a URL and a feed entry, so it can be cited. Responses carry the `stale`, `age_hours` and
`degraded` fields when they are not fully live. The shape of each payload is in `docs/DATA.md` and the tests.

![The embed page](docs/embed.png)

## Run it locally

Requires Node 22 and a CoinGecko Pro API key (the app calls `pro-api.coingecko.com`; it was built on the Analyst plan).

```sh
git clone <this repo> && cd parity
npm install
cp .env.example .env        # set COINGECKO_API_KEY
npm run dev                 # http://localhost:5640
```

No key yet? Run it on the saved sample data instead, with no API calls:

```sh
PARITY_FIXTURES=1 npm run dev
```

| Variable | Required | What for |
|---|---|---|
| `COINGECKO_API_KEY` | yes, for live data | CoinGecko Pro API key. Without it the app starts and serves the committed snapshot, labelled stale |
| `SOLANA_RPC_URL` | no | Solana JSON-RPC endpoint. Default: the public mainnet-beta endpoint |
| `PARITY_FIXTURES` | no | Set to `1` on the command line of `npm run dev` to answer from `tests/fixtures`. The pages then say "Sample figures". The code path is removed from production builds |

On the first live request the server needs about 34 CoinGecko calls and a few seconds. On Vercel, set
`COINGECKO_API_KEY` in the project's environment variables and deploy; the project builds with `@sveltejs/adapter-vercel`
for Node 22, and every function has `maxDuration` 60. The snapshot is bundled into the function, so the fallback works
without any storage.

## Checks

```sh
npm test            # 40 tests: engine and rule, API, cold start, badges and feeds, degraded sources, i18n
npm run check       # Paraglide compile, svelte-kit sync, svelte-check
npm run build       # production build for Vercel
npm run report      # prints the live table and the events from the fixtures, for a human check against docs/DATA.md
npm run snapshot    # refreshes the committed snapshot from live data (about 115 calls, needs the key)
```

- `npm run snapshot -- --fixtures` builds the snapshot offline from the fixtures.
- `node tests/look.mjs /asset/jitosol jitosol 1440` saves screenshots to `tests/screenshots/` (needs Chrome and the dev
  server on 5640; `FOLD=1` for the first viewport only, `SKIPDARK=1` for light only).
- `tools/probe/` holds the scripts that measured the APIs for `docs/DATA.md`; `rule.mjs` is the reference
  implementation of the event rule.

Stack: SvelteKit 3 (Svelte 5), Tailwind CSS 4, Paraglide, Atkinson Hyperlegible. The product brief is `PRODUCT.md`
and the design system is `DESIGN.md`.

## Screenshots

| Home | One asset |
|---|---|
| ![Home](docs/home.png) | ![JitoSOL](docs/asset.png) |

| Events | Embed |
|---|---|
| ![Events](docs/events.png) | ![Embed](docs/embed.png) |

Screenshots are taken from the sample data (`PARITY_FIXTURES=1`, as of 4 Dec 2026), which is why they carry the
"Sample figures" tag. The live site does not.

## Limits

- **A measurement of DEX closes on Solana.** It is not redemption value, not CEX prices, and not the price a trade of
  any size would get. A 15 bp gap on a $0.4M pool is within one trade of noise.
- **USDC's absolute USD peg cannot be measured on chain.** USDC and USDT are shown as a pair (USDC trades about 9 bp
  above USDT as a rule). If USDC itself depegged, every USDC-quoted stable would show the same move; a common-mode
  note ("USD anchor suspect (USDC)") flags that, but it has never been tested on a real USDC event.
- **Thin assets.** USDe on Solana is thinly traded: when CoinGecko's own series showed a 104 bp daily drop in February
  2026, the Solana pools saw about 43 bp on $1 to $2k of volume, and the rule does not catch it reliably. INF trades
  through Sanctum itself, so its DEX pools are tiny and it is low confidence. bSOL, JupSOL and USDe have a usable
  consensus in only about 40 to 60 % of hours.
- **Estimated fair values.** bSOL, JupSOL and INF history is a back-projection with a band of about 7 bp at 90 days.
  Events use deviation from a 7-day normal, so the slow drift cancels, but the level does not.
- **EURC and WBTC include their reference's noise.** EURC cannot be read better than about 40 bp (the EUR rate comes
  from CoinGecko); WBTC (Wormhole) has about 12 bp of stdev on thin pools.
- **A short, calm window.** The rule is tuned on 185 days. Hourly history is limited to what CoinGecko's pool candles
  hold, no liquidity history exists, and supply is shown only for now, because mint and burn flow cannot be
  rebuilt without an indexer.
- **Caches are per server instance.** The 10-minute computation is held in memory, so on Vercel each cold instance
  repeats its 34 calls. The CDN cache in front of the endpoints absorbs most of this.
- **The public Solana RPC is rate limited.** Set `SOLANA_RPC_URL` for steady traffic. If it fails, the LSTs show no
  reading and a note, and the other seven assets are served.

Not financial advice. Read-only.

## Data attribution

Pool prices, hourly candles, pool liquidity and volume, and BTC, SOL, USDC, USDT and EURC prices by
[CoinGecko](https://www.coingecko.com/en/api) (API and onchain / GeckoTerminal data). Stake pool state, token supply
by [Solana](https://solana.com) RPC; JitoSOL history from the [Jito Kobe API](https://kobe.mainnet.jito.network),
mSOL history from the [Marinade API](https://api.marinade.finance). CoinGecko's attribution is on every page and in
every badge and feed.

## License

[MIT](LICENSE), © 2026 Draka.
