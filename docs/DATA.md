# Parity: data contract (phase 0)

What CoinGecko's onchain API, Solana RPC and a few public stake-pool APIs can support for a peg monitor of 12 Solana assets. Measured 2026-12-04 (UTC). Raw samples: `tests/fixtures/` (see `tests/fixtures/index.md`). Scripts: `tools/probe/` (`p*` fetch, `a*` analyse, `rule.mjs` is the reference implementation of the event rule, `series.mjs`/`a6_gaps.mjs` build the gap series).

## 0. Verdict

Buildable, with these constraints the engine and UI must respect:

1. **Pool choice is the product.** `reserve_in_usd` and `top_pools` are polluted by spoofed pools (USDC's top pool is MONERO/USDC at "$8.1B" liquidity; "USDT / USDT" pools at $6B). Pools must be hand-picked (section 1).
2. **Use hourly CLOSES of a multi-pool consensus, never low/high.** Wicks are everywhere: in 185 days an hour had a pool low/high at 25 bp or more from par in 2,623 of 4,438 hours for the USDC/USDT pools, versus 805 hours for closes and 0 to 1 events after the consensus and duration rules.
3. **USDC cannot be measured against USD on chain.** On chain it is only measurable against USDT. Its absolute peg needs an off-chain anchor (section 1.4).
4. **LST fair value is exact now for all five, exact history for JitoSOL and mSOL, estimate-only history for bSOL, JupSOL, INF** (section 4).
5. **Quiet market.** Under a sane rule there are few events: 11 in 185 days across 12 assets, of which 4 are one cross-LST episode (section 3). The UI must have a good empty state and show "wobbles" and the stability ranking, not only events.
6. **CoinGecko's own off-chain coin prices are only a sanity flag.** They glitch (mSOL showed -10% on 2026-06-28 while every pool said -15 bp; CG's EUR conversion jumped 1.1569 to 1.1472 for 4 hours on 2026-08-16). Never let them create or end an event.

No hard blocker.

## 1. Reference pools

### 1.1 Candidate pools and what was chosen

Method: `/tokens/{mint}/pools` sorted by default and by `h24_volume_usd_desc`, then filtered by hand (partner must be SOL, USDC, USDT, PYUSD, USDG or the other wrapper; real dex; real volume). Liquidity numbers are `reserve_in_usd` today and are unreliable for prop AMMs (`humidifi`, `zerofi`, `manifest` show $0 to $0.1M liquidity with $10M+ daily volume, so they are used only where nothing else exists).

| Asset | Reference unit | Primary pools (address, dex, partner, liq, v24h) | Notes |
|---|---|---|---|
| USDC | USDT (relative) | `BZtgQEyS6eXUXicYPHecYQ7PybqodXQMvkjUbP4R8mUU` raydium-clmm USDC/USDT $1.8M, $6.4M; `23XoPQqGw9WMsLoqTu8HMzJLD6RnXsufbKyWPLJywsCT` byreal $1.1M, $11.5M; `4fuUiYxTQ6QCrdSq9ouBYcTM7bqSwYTSyLueGZLTy4T4` orca $0.6M, $1.5M | byreal prints junk closes (-357 to +540 bp in single thin hours) |
| USDT | USDC (par) | same three pools, token=USDT | mirror of USDC (section 1.4) |
| PYUSD | USDC (par) | `9tXiuRRw7kbejLhZXtxDxYs2REe43uH2e7k1kocgdM9B` orca $17.9M, $17.5M; `GVJfHJsvrsWZmVj2JVQ3KyY1n7azyi8Z2FdBPxucUe58` manifest (orderbook, v24 $10M) | best-measured stable (stdev 0.8 bp) |
| USDe | USDC par, via PYUSD/USDG | `FXPopoKVLHeXonysHMEonZZJ4nsUdFqr4RpFuAvLUvFB` orca USDe/PYUSD $2.2M, $0.6M; `2QE3DepmF4kye9Y9Yh6AXEYUarRsoUFGzdoJhAa9BBQ6` meteora USDe/USDG $1.5M; `5p58XYzEUuvceAb4momaQ943rTPLgigdBXtJNdnZTDJ9` orca USDG/USDe $1.4M | no real USDC/USDT pool: all thin. Partner PYUSD is converted with PYUSD's own consensus gap; USDG is assumed $1 (flag it) |
| EURC | EUR | `ArisQNcbjXPJD7RgPRvysatX3xcfHPTbcTkfD8kDoZ9i` orca EURC/USDC $0.43M, $4.3M | single pool. Others (raydium `2zVV22u...`, EURC/SOL pools) have median hour volume under $3 and are skipped |
| cbBTC | BTC | `HxA6SKW5qA4o12fjVgTpXdq2YnZ5Zv1s7SB4FFomsyLM` orca cbBTC/USDC $3.3M, $40M; `CeaZcxBNLpJWtxzt58qQmfMBtJY8pQLvursXTJYGQpbN` orca cbBTC/SOL $4.2M, $9.4M; `7ubS3GccjhQY99AYNKXjNJqnXjaokEdfdV915xnCb96r` meteora cbBTC/USDC; `J2gBtnqvzBkWEeNHKrph5WRckxD1waWhVEjRUrUhGhjc` zerofi cbBTC/USDC | 4 pools, robust |
| WBTC | BTC | `B5EwJVDuAauzUEEdwvbuXzbFFgEYnUqqS37TUM1c4PQA` orca WBTC/SOL $1.3M, $16M; `4kdxjt8pKEW4qV4ji4HANixwswDJw3Egn8L4x2BEWQqT` meteora WBTC/SOL; `55BrDTCLWayM16GwrMEQU57o4PTm6ceF9wavSdNZcEiy` orca WBTC/USDC | thin: stdev 12 bp vs 4 for cbBTC. The cbBTC/WBTC pools (`4v8ufj8H...` orca $1.0M, v24 $20M; `53oyyjgy...`) give the pure wrapper-to-wrapper ratio, no BTC reference needed; kept as a cross-check, not in the consensus |
| JitoSOL | SOL (fair rate) | `Hp53XEtt4S8SvPCXarsLSdGfZBuUr5mMmZmX2DRNXQKp` orca $3.8M, $4.4M; `2uoKbPEidR7KAMYtY4x7xdkHXWqYib5k4CutJauSL3Mc` raydium-clmm $1.1M; `BoeMUkCLHchTD31HdXsbDExuZZfcUppSLpYtV3LZTH6U` meteora $0.7M | |
| mSOL | SOL (fair) | `HcjZvfeSNJbNkfLD4eEcRBr96AD3w1GpmMppaeRZf7ur` meteora $1.1M, $1.9M; `8EzbUfvcRT1Q6RL462ekGkgqbxsPmwC5FMLQZhSPMjJ3` raydium-clmm $0.5M, $2.8M | |
| bSOL | SOL (fair) | `8phK65jxmTPEN158xLgSr4oZvssw9SyTErpNZj3g7px4` orca $0.4M, $0.1M; `DvWpLaNUPqoCGn4foM6hekAPKqMtADJJbJWhwuMiT6vK` meteora $0.3M | thin; 40% of hours have a usable consensus |
| JupSOL | SOL (fair) | `DtYKbQELgMZ3ihFUrCcCs9gy4djcUuhwgR7UpxVpP2Tg` orca $0.1M, $1.1M; `bNcdL9Hy85c9qb4hRavAUFtJUiyRPh3u96jerFqZQq6` meteora | thin |
| INF | SOL (fair) | `8iibPkw7zbNHMPcihHeBgcL7rDnHteZb2NfvTy8bNm7d` meteora INF/SOL $0.12M, $0.04M; `GNZEf3uE87tacXe13xKzEUi5ZiZu4avifwQa3vz5ZyPs` manifest | DEX liquidity is tiny: INF trades through Sanctum Infinity itself, which is not a pool CoinGecko indexes. Treat INF as low confidence. The manifest pool once printed +454,000 bp |

### 1.2 Units: what `currency` and `token` do

`/onchain/networks/solana/pools/{pool}/ohlcv/{day|hour|minute}`; response `data.attributes.ohlcv_list = [[ts, o, h, l, c, volume], ...]`, newest first, `ts` is the candle START (unix s).

- `currency=usd` (default): price of the pool's BASE token in USD, volume in USD. Ignores nothing useful for pegs: the USD price is token price times GeckoTerminal's own USD price of the quote token, which for USDT carries a 0.05 to 0.14 % bias versus CoinGecko's off-chain price (GT shows USDC 1.00046 and USDT 1.00051; CG shows 0.99907 and 0.99862). Do not use it to measure a peg.
- `currency=token`: price of the base token in quote-token units. `token=base|quote|<mint>` selects which token is priced (`token=<mint>` works and is the safe form). Verified on JitoSOL/SOL: `token=<JitoSOL mint>` gives 1.3132 (SOL per JitoSOL), `token=<SOL mint>` gives 0.7615.
- **Volume in token mode is in units of the OTHER token (the partner)**, not USD: measured ratio usd-volume/token-volume equals the partner's USD price (JitoSOL/SOL 68.9 = SOL; cbBTC/SOL 71.3; EURC/USDC 1.0001; WBTC/cbBTC 60,350 = BTC). Convert with the partner's USD price, or fetch a second `currency=usd` call (the app should convert: partner SOL x SOL/USD, partner BTC x BTC/USD, stables x 1).
- `aggregate` other than 1 is rejected for day (`400 Invalid aggregate. Allowed values: 1`); hour and minute accept aggregates (hour aggregate=4 worked), not used.
- `limit` max 1000 (`400` above). Default 100.

### 1.3 Price in the reference unit

Let `c` = hourly close in partner units (token mode), `t_end = candle start + 1 h` (the close happens at the END of the candle; aligning a close with the reference at the candle START introduced 100+ bp of fake noise for BTC, fixed in `a6_gaps.mjs`).

| Class | gap (bp) = (price_in_ref / 1 - 1) x 10,000 where price_in_ref is |
|---|---|
| USDT, PYUSD | `c` (USDC par). USDT/USDC pool read as USDT priced in USDC |
| USDC | `c` of the USDC/USDT pools (USDC priced in USDT). Relative only, see 1.4 |
| USDe | `c` x (1 + PYUSD consensus gap) when partner is PYUSD; `c` when USDC/USDG (USDG assumed 1) |
| EURC | `c_USDC / EURUSD(t_end)` where `EURUSD = trailing 12 h median of (bitcoin_usd / bitcoin_eur)` from `/coins/bitcoin/market_chart`. A median is required: the raw ratio has hours with 25 bp+ jumps (38 of 4,320), e.g. 2026-08-16 16:00-19:00 |
| cbBTC, WBTC | `c_USDC / BTCUSD(t_end)` or `c_SOL x SOLUSD(t_end) / BTCUSD(t_end)` with CoinGecko hourly BTC and SOL |
| LSTs | `c_SOL / fair_SOL_per_token(t)` (section 4) |

**The reference is read AT the close, never carried to it (cbBTC, WBTC).** `BTCUSD(t_end)` and `SOLUSD(t_end)` are the CoinGecko point of the hour that starts at `t_end` (at most 10 min after it; the 5-minute and hourly series both have a point at :00). Older hours are carried forward only across a hole INSIDE the published history (unchanged, as calibrated). A close the series does not cover yet has no BTC gap at all (`refs.js` `atClose`):

- the open hour: its candle close is the latest trade (seconds old), while `t_end` lies in the future. Until 2026-12-04 the engine carried the reference of the hour START to it, so the open hour compared a fresh pool price with a bitcoin price up to an hour old. On 2026-12-04 bitcoin fell from 51,108 at 16:00 to 50,722 at 16:55 UTC on CoinGecko's 5-minute series (−76 bp) and cbBTC's pools closed the hour near 50,614: at 16:59 cbBTC read −83 bp and WBTC −70 bp (the deployed site, with candles cached a few minutes earlier, −67 and −60), both `watch`, while every complete hour of that day was within −6 to +5 bp (cbBTC) and +9 to +21 bp (WBTC), with 3 to 4 pools agreeing;
- the hour that just closed, before CoinGecko publishes the point of its close (5 to 10 min after the hour): at 17:02 the newest point was 16:55, so the 16:00 hour was priced against 16:00 and read −83 bp for cbBTC.

Even a few minutes of lag is not small: bitcoin fell 66 bp in the five minutes to 16:35 that day. There is no honest same-moment open-hour reading from these inputs (the time of the partial candle's last trade is unknown, the reference lags by minutes), so the BTC wrappers' live gap is the latest hourly close whose own reference is published, labelled with that hour (`partial: false`, `read_at` = its close). It is the same number as the last point of the hourly series. The other classes are not exposed: the LSTs are measured in SOL against an on-chain rate (no market reference), the dollar stables against USDC at par, and EURC's EUR/USD is the 12 h median of a ratio of two same-time bitcoin prices, which a single late point cannot move.

**BTC reference check.** cbBTC and WBTC have different custodians and pools but one reference. Hours in which both QUALIFY (at least T from their own normals, their pools agreeing) on the same side by amounts within T of each other form "BTC reference suspect" runs (`pair.js` `btcCommonMode`, `btc_common_mode` in the API): their events are annotated `btc_reference_suspect` (an annotation, never a gate: events are not removed) and a live reading in such an hour carries `reference_suspect: true` and stays `normal` instead of `watch`. It never fired on the 185-day fixtures or the live window of 2026-12-04.

Live price: `GET /onchain/networks/solana/pools/multi/{up to 30 addresses}` returns, in one call, `base_token_price_quote_token`, `quote_token_price_base_token`, `base_token_price_usd`, `reserve_in_usd`, `volume_usd.{m5,m15,m30,h1,h6,h24}`, `transactions.*`, `price_change_percentage.*` (fixture `_all/pools_multi.json`). The 33 reference pools need 2 calls. `/tokens/multi` (1 call, 12 mints) gives `price_usd`, `total_supply`, `volume_usd.h24`, but its `price_usd` is derived from the pool GT trusts most and is not a peg measure (USDe 1.0222 and EURC 1.0835 USD, which is GT's USD conversion of a thin pool).

### 1.4 USDC, USDT and "what if USDC depegs"

On chain USDC and USDT are mirror images: median USDC-in-USDT is +8.6 bp (USDC trades above USDT by about 9 bp, stdev 4.6 bp), so a naive table shows USDC +8.6 and USDT -8.6. That is a pair basis, not two independent measurements. Recommendation:

- Present the row as "USDC vs USDT (pair)" with the offset, and a **USD anchor from CoinGecko off-chain** (`/simple/price?ids=usd-coin,tether&vs_currencies=usd`, now 0.99910 and 0.99862) shown beside it, clearly labelled off-chain.
- Attribute a pair event by the off-chain moves of each coin (the one that moved against its own off-chain USD price). When both are flat, label it "USDC/USDT pair dislocation" (the one such event in 185 days: 2026-06-10 10:00, 35 bp, 3 pools agreeing, $139k volume; neither coin shows 25 bp on CG's daily series that day).
- All other stables (PYUSD, USDe, EURC via USDC) are measured against USDC at par. **If USDC itself depegs by x, every USDC-quoted stable shows -x together.** Common-mode detector: when PYUSD, USDT and USDe all show the same-sign gap of at least the threshold in the same hour, raise "USD anchor suspect (USDC)" and annotate those events instead of listing them as separate depegs. This is untested on real data (no USDC depeg exists in the window) so ship it as an annotation, not a gate.

## 2. History

Tested on JitoSOL/SOL orca (`Hp53...`) and cbBTC/USDC orca.

| Timeframe | Rows per call | Depth reachable | Notes |
|---|---|---|---|
| day | 1000 limit returns **183** (a 6-month window per request) | `before_timestamp` pages further: a request with `before_timestamp` = 190 days ago returned 181 more rows, so about 12 months | One call per pool covers 183 days. |
| hour | up to 1000 | **at least 13 months** (10 pages tested, back to 2025-10-13; not exhausted) | 3 pages = 125 days, 5 pages = 208 days |
| minute | up to 1000 | 1000 candles covered 17 h on cbBTC/USDC (dense) and 4 to 5 days on thin pools | 6 pages reached 2.5 days back. Too expensive for the product; not used |

- **`before_timestamp` is inclusive**: the first candle of page n+1 is the last candle of page n (verified). Dedupe by `ts`. 3 pages gives 2,998 unique rows, not 3,000.
- **Missing hours are omitted, never filled and never zero-volume.** Across 35 pools 0 rows had volume 0. Coverage over the last 90 days (of 2,160 hours): USDC/USDT raydium 100 %, orca 100 %, byreal 99.5 %; PYUSD orca 99.4 %; EURC orca 100 %; cbBTC orca 100 %; Jito orca 99.7 %; mSOL meteora 96 %; bSOL meteora 94 %; JupSOL orca 94 %; INF meteora 95 %; USDe orca FXPopo 85 %, USDe/USDG meteora 32 %, WBTC/cbBTC meteora 72 %. A missing hour means no trade, so the engine must treat it as unknown and carry nothing forward.
- **90 days at hourly resolution by paging: yes**, 3 calls per pool (2,998 candles). 185 days is 5 calls.
- Candle `ts` boundaries are hour-aligned UTC. The latest candle is the current partial hour.

## 3. Event rule

### 3.1 Findings that shape the rule

1. **Wicks**: single-trade low/high prints are routine. USDC/USDT pools: 2,623 of 4,438 hours had a low or high 25 bp or more away from par; hours where a pool CLOSE was 25 bp away: 805; after consensus and duration: 1 pair event. byreal alone printed -357 and +540 bp closes with $100 to $10k volume.
2. **A volume-weighted median is wrong.** One orca pool (60 % of an hour's volume, $544k) closed cbBTC +452 bp while three other pools sat within 5 bp (2026-11-21 19:00). Use the **plain median** over eligible pools; volume only decides eligibility. With 2 pools the median is their mean, and the event test then requires both to agree.
3. **Structural basis exists everywhere**: USDC +8.6 bp, USDe -3 bp (and -30 bp for weeks in Dec 2025 to Feb 2026 on the thin PYUSD pool), LSTs -7 to -15 bp (JitoSOL -7.4, mSOL -14.9, bSOL -7.9, JupSOL -10, INF -21.7), EURC -4 bp with 15 bp stdev from FX noise. An absolute threshold would either miss real spikes or flag a permanent basis as an endless event. So events use **deviation from the asset's own trailing 7-day median**, with flagged hours excluded from the baseline (a persistent depeg stays flagged; a persistent basis is absorbed).
4. **Implausible prints exist**: INF/SOL manifest printed +454,415 bp. Drop pool-hours more than 1,000 bp from the reference.
5. **Reference-unit noise sets the floor** for EURC (FX source) and BTC wrappers (hourly BTC alignment).

### 3.2 Recommended rule v1 (code: `tools/probe/rule.mjs`, `RULE_V1`)

Per asset and hour (hour start `t`):

1. **Eligible pool-hours**: pools with a candle in hour `t`, `|gap| <= 1000 bp`, and hour volume >= **$250** (partner volume converted to USD). If only one pool is eligible its volume must be >= **$1,000**. Otherwise the hour is unknown.
2. **Consensus gap** = median of eligible pool close gaps.
3. **Baseline** = median of the consensus gap over the previous 168 hours, using only hours not flagged, needs >= 24 points.
4. **Qualifying hour**: `|consensus - baseline| >= T` and at least `min(2, eligible pools)` pools individually beyond `T` from the baseline on the same side.
5. **Event** = at least **D** qualifying hours of the same sign with no more than 3 hours between consecutive qualifying hours. `start` = first qualifying hour, `end` = last + 1 h, `peak` = largest deviation. `confidence = multi_pool` if any qualifying hour had 2+ eligible pools, else `single_pool` (show it greyed). The shipped ranking, hours at par (3.4), has no event penalty, so confidence does not enter it.

| Class | T (bp vs own baseline) | D (hours) |
|---|---|---|
| USDC, USDT, PYUSD, USDe | 15 | 2 |
| EURC | 40 | 8 |
| cbBTC, WBTC | 50 | 2 |
| JitoSOL, mSOL, bSOL, JupSOL | 15 | 2 |
| INF | 25 | 2 |

Severity labels for the UI: peak deviation below 2x T "minor event" (first suggested as "wobble"; shipped as "Minor event", code `minor`), 2x to 5x "depeg", above 5x (or above 100 bp) "major".

### 3.3 Calibration results (185 days of hourly data, 2026-06-02 to 2026-12-04, all sensitivity in `tools/probe/a16_sensitivity.mjs`)

Events by minimum duration, cell = D 1h / 2h / 4h / 8h:

| Asset | T=lowest tested | recommended T | note |
|---|---|---|---|
| USDT / USDC | T15: 4/0/0/0 | T15: 4/0/0/0 raw, 1 after pair rule | 1-hour blips vanish at D=2 |
| PYUSD | T15: 16/0/0/0 | 0 | |
| USDe | T15: 42/2/1/0 | 2 | |
| EURC | T30: 54/38/25/1 | T40 D8: 1 | FX noise: D must be long |
| cbBTC | T40: 2/1/0/0 | T50: 0 | |
| WBTC | T40: 2/0/0/0 | T50: 0 | |
| JitoSOL | T10: 8/2/0/0 | T15: 0 | |
| mSOL | T10: 23/11/5/3 | T15: 3 | |
| bSOL | T10: 5/1/1/0 | T15: 1 | |
| JupSOL | T10: 12/2/1/0 | T15: 2 | |
| INF | T15: 21/8/0/0 | T25: 1 | |

Resulting 11 distinct events (the USDC/USDT pair event is reported on both rows) (`tests/fixtures/_derived/events_rule_v1.json`):

| Asset | Start (UTC) | Peak vs baseline | Hours | Pools | Volume | Real? |
|---|---|---|---|---|---|---|
| mSOL | 2026-06-11 11:00 | -39 bp | 2 | 2 | $494k | yes, two pools agree |
| USDC/USDT pair | 2026-06-10 10:00 | +/-35 bp | 2 | 3 | $139k | pair dislocation |
| USDe | 2026-06-24 23:00 | -17 bp | 2 | 1 | $6k | single pool, low confidence |
| **LST episode 2026-08-22 15:00** | mSOL -17.7, bSOL -21.3 (3 h), JupSOL -40.6, INF -95.8 (single pool) | | 2 to 4 | 2 | JupSOL $3.1M | **same hour in four independent assets**: a market-wide LST discount spike |
| mSOL | 2026-10-12 22:00 | +19.5 bp (premium) | 2 | 2 | $442k | yes |
| JupSOL | 2026-10-29 18:00 | -21.5 bp | 4 | 2 | $279k | yes: the day mSOL (-34 bp at 21:00) and JitoSOL (-25 bp at 22:00, $1.07M) also spiked for one hour each; they fail D=2 |
| **USDe** | 2026-10-30 00:00 | -23.1 bp | 6 | 2 | $833k | yes: CoinGecko's own daily series has USDe -28 bp, PYUSD -26 bp, USDT -18 bp that day (a USD-wide move) |
| **EURC** | 2026-10-31 03:00 | -43.7 bp | 9 | 1 | $256k | yes: CG off-chain EURC -50 bp on 10-31 and -39 on 11-01 |

**Known real events and what the rule does with them:**

- 2026-10-30 USDe and 2026-10-31 EURC: caught (table).
- 2026-08-22 LST spike: caught for 4 of 5 LSTs; JitoSOL has 3 deep pools and did not breach 15 bp for 2 hours.
- USDe -104 bp daily on 2026-02-10 (CG, 365d daily data) and +50 bp 2026-01-19: the Solana pool saw -43 bp (2026-02-09) and -41 bp (2026-01-18) in `_events/usde_feb_*`, on **$1 to $2k of daily volume**. With the $250 floor only 3 events appear in Dec 25 to Feb 20 (Jan 17 -32 bp, Jan 18 -41 bp, Feb 1 -50 bp); at $500 none. This window predates the active USDe/USDG pools. So the rule does not catch Feb 2026 reliably: thin-pool volume is the limiting factor, say so in the UI ("USDe on Solana is thinly traded; CEX moved 104 bp, Solana pools moved 43 bp").
- cbBTC 2026-06-01 to 06-13: CG shows cbBTC 2 to 6 % away from bitcoin (daily); the hourly pool-versus-daily-BTC calc gives daily closes -700 to +409 bp. Not usable: the daily reference is too coarse in a volatile week and CG's own cbBTC series looks glitched. Excluded from calibration; no claim either way.
- mSOL 2026-06-27 to 06-30: CG shows -10 %, the pools show -12 to -19 bp every day. **CG glitch**, ignored. This is why off-chain prices cannot drive events.

**Wicks ignored (proof)**: hours with any pool low/high beyond T versus hours with any pool close beyond T: USDC/USDT 2,623 / 805; PYUSD 373 / 75; USDe 94 / 55; EURC 97 / 3; cbBTC 970 / 23; WBTC 1,447 / 15; JitoSOL 318 / 26; mSOL 51 / 10; bSOL 24 / 4; JupSOL 889 / 750 (its orca pool is thin); INF 171 / 63. Consensus plus D=2 reduces those to the events above.

**Caveat: the rule is tuned on one 185-day window and EURC D=8 is tuned to a single event.** Say "calibrated on 185 days of data" in the published rule, not "validated".

### 3.4 Stability ranking (30 and 90 days)

Shipped as **hours at par**: the share of measured hours in the window whose gap to the reference was under 0.10 % as displayed (whole bp, half away from zero: 9.5 bp shows "0.10 %" and is not at par), one decimal rounded down, ranked on 30 days with the 30-day p95 |gap| as the tie-break. USDC and USDT are not ranked (one pair). The first version ("share of hours within T of the 7-day baseline") was about 100 for 11 of 12 assets by construction and was replaced.

Computable from the consensus: `tests/fixtures/_derived/stability_metrics.json` has per asset: coverage (hours with a consensus), median gap, p5/p95, max |gap|, share of hours within 10 bp, stdev. 90-day stdev (bp): PYUSD 0.8, USDe 3.0, cbBTC 4.0, JitoSOL 3.7, USDC/USDT 4.6 (pair), bSOL 2.5, JupSOL 4.9, mSOL 5.3, INF 6.8, WBTC 12, EURC 14.6. Coverage is part of the story: bSOL 40 %, JupSOL 46 %, USDe 57 % of hours have a usable consensus; show it, and do not rank assets with coverage under 30 %.

## 4. LST fair value

| Asset | Current rate (SOL per token) | Method | History |
|---|---|---|---|
| JitoSOL | 1.31481 | SPL stake pool `Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb`: `total_lamports` u64 LE at offset 258 / `pool_token_supply` u64 at 266 (owner `SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy`) | **Exact, daily since 2023-01-01** (1,425 points): `POST https://kobe.mainnet.jito.network/api/v1/stake_pool_stats` body `{"bucket_type":"Daily","range_filter":{"start":"2023-01-01T00:00:00Z","end":"<now>"},"sort_by":{"field":"BlockTime","order":"Asc"}}` returns `tvl[]` and `supply[]` (lamports); rate = tvl/supply/1e9. The last point equals the on-chain read to 15 digits. GET ignores the range filter and returns 8 points |
| bSOL | 1.32914 | same layout, pool `stk9ApL5HeVAwPLr3TLhDXdZS8ptVu7zp6ov8HFDuMi`, offset 258/266 | none found. `stake.solblaze.org/api/v1/stats` has the current rate (`bsol_to_sol` 1.32914022, apy 4.91 %) only |
| JupSOL | 1.22277 | same layout, pool `8VpRhuxa7sUUepdY3kQiTmX9rS5vx4WgaXiAnXq4KCtr` (owner `SPMBzsVU...`) | none found |
| mSOL | 1.42181 | Marinade state `8szGkuLTAux9XMgZ2vtY39jVSowEcpBfFfD8hXSEqdGC` (owner `MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD`, 2,616 bytes): `msol_price` u64 LE at **offset 512**, SOL per mSOL = value / 2^32; `msol_supply` u64 at offset 504 (equals getTokenSupply). Matches `https://api.marinade.finance/msol/price_sol` (1.4218135486) | **Exact, any day in the last year**: `GET https://api.marinade.finance/msol/apy/{N}d` returns `start_time`/`start_price` for N days ago (N=1..365 tested up to 190). One call per day. Prices are point-in-time near 02:10 UTC, updated roughly daily (4 of 189 steps went down by float noise) |
| INF | 1.46738 | Sanctum Infinity pool state `AYhux5gJzCoeoc1PoJ1VxwPDe22RwcvpHviLDD1oCGvW` (owner program `5ocnV1qiCgaQR8Jb8xWnVbApfaygJ8tNoZfgPwsgx9kx`, 240 bytes, found as the INF mint authority): `total_sol_value` u64 LE at **offset 0** (lamports) divided by INF supply (`getTokenSupply`, 9 decimals). The INF mint pubkey appears at offset 144. The pool is not an SPL stake pool | none found |

Fixture: `_chain/accounts_and_supply.json` holds the base64 account data and the supplies read in the same minute, so the rates reproduce offline (`tools/probe/a3_fair.mjs`). SPL stake pool fields: account_type u8 at 0 (=1), pool_mint at 162, last_update_epoch u64 at 274. Rates are step functions: the stake pool value only moves at `UpdateStakePoolBalance` (once per epoch, `last_update_epoch` 1104 now), so an hour-by-hour discount contains up to 1.3 bp per day of staleness. mSOL and INF update more often.

**Do not use** `https://sanctum-s-api.fly.dev` (returned an obvious mock payload: `sol_per_lst` 1.084, fake mint) and `https://extra-api.sanctum.so/v1/sol-value/current`: it answers but is stale or wrong (bSOL 1.2907 vs on-chain 1.3291, JitoSOL 1.2759 vs 1.3148, INF 1.4078 vs 1.4674; apy endpoint returns 0).

Other options tested: `getSignaturesForAddress` on the pool accounts returns 1,000 signatures per 5 hours (about 4,800 a day), so reconstructing deposits from transactions is impractical without an indexer; CoinGecko has no stake-rate field (only market price).

### 4.1 Honest fallback for bSOL, JupSOL, INF history

Fair rate rises monotonically per epoch. Back-project from today's exact rate with a constant continuous growth rate `r`: `fair(t) = fair_now * exp(-r * (now - t)/365d)`, with `r` = the trailing 30-day growth of JitoSOL from Kobe (4.74 % now; Marinade's own is 5.04 %). **Measured error** on mSOL, where the truth is known and we used JitoSOL's rate: mean 1.1 / 3.0 / 9.9 bp and max 2.4 / 7.0 / 29.4 bp over 30 / 90 / 190 days. With mSOL's own trailing rate it is 0.3 / 0.8 / 2.9 bp mean. Rules:

- Label every back-projected rate `estimate` with the error band above (about 7 bp at 90 d, 30 bp at 190 d). Never show it as exact.
- Gaps and stability for bSOL/JupSOL/INF over 90 days carry that band. Events use deviation from a 7-day baseline, so the slow drift error cancels; that is another reason for the relative rule.
- The app can improve it over time by recording the exact rate daily (needs storage; Vercel Hobby has none beyond a free KV/Blob) and interpolating linearly between recorded points.

## 5. On-chain supply

`getTokenSupply` (public RPC, finalized), 2026-12-04: USDC 7,745,334,725.2; USDT 3,839,902,951.6; PYUSD 720,640,824.0; USDe 268,954,897.0; EURC 114,363,135.9; cbBTC 3,180.49; WBTC 2,362.46; JitoSOL 7,661,842.5; mSOL 1,556,835.7; bSOL 659,184.5; JupSOL 3,946,731.4; INF 1,254,067.6. Decimals: 6 (USDC, USDT, PYUSD, EURC), 9 (USDe, LSTs, INF), 8 (cbBTC, WBTC). Full JSON in `_chain/accounts_and_supply.json`. Note USDe supply here (268.95M) is the Solana bridged supply; `/tokens/multi` shows `total_supply` 268.95M too but `market_cap_usd` 4.9B is the global figure.

**History without an indexer: not available.** `getSignaturesForAddress(mint)` returns 1,000 signatures covering 0.00 h (USDC), 0.01 h (cbBTC), 0.9 h (EURC), 3.9 h (INF), 9.8 h (USDe): transfers reference the mint, so mint/burn flow cannot be isolated. CoinGecko `market_chart` has `market_caps`; market_cap / price gives GLOBAL supply (USDC 68.4B vs 7.7B on Solana, cbBTC 108,970 vs 3,180), exact only for Solana-native tokens (JitoSOL 7,661,904 vs 7,661,842 on chain). So: show current Solana supply only, plus a CoinGecko global-supply 30-day trend for Solana-native LSTs if wanted, labelled as such.

## 6. Cost, freshness, limits

**Plan limits** (`GET /key`, Analyst): 500 requests/min, 500,000 credits/month, 1 credit per successful call; 4xx/5xx cost no credit but count toward the per-minute limit. Response headers carry no rate-limit counters (`tests/fixtures/_mech/response_headers_example.json`); `cache-control: max-age=30, s-maxage=10` on onchain endpoints, so the CDN may serve up to about 10 to 30 s stale data. Usage by this phase: about 345 CoinGecko calls (budget 400).

**Calls for a full refresh of all 12 assets**, 33 distinct reference pools (the cbBTC/WBTC and 5 extras can be dropped, 22 pools carry the consensus):

| Job | Calls | Notes |
|---|---|---|
| Live table | 2 (`pools/multi` x2) + 1 (`/simple/price` bitcoin, solana, usd-coin, tether, euro-coin in usd and eur) + 1 (`tokens/multi`, optional) | plus 1 RPC `getMultipleAccounts` for 5 LST accounts and 1 for supplies (free) and Jito/Marinade history calls (free, non-CoinGecko) |
| Hourly delta (last 48 h per pool) | 22 (`ohlcv/hour?limit=48`) + 3 refs | event engine, once per hour |
| Cold start / 90-day backfill | 22 pools x 3 hour pages = 66, + 22 day = 88; + BTC usd, BTC eur, SOL usd hourly 90d (3) | about 95 calls; 185 days is about 160 |
| Per-asset page history | none extra: serve from the cached hourly series | |

Recommended server cache TTLs: live pool prices 30 s (matches CDN max-age), simple prices 60 s, LST on-chain reads 5 min (rates change per epoch), hourly series and events 10 min (a new hour appears at :00; only the last partial hour changes), 90-day backfill 6 h, stability metrics 1 h, Jito Kobe/Marinade history 24 h, token supply 5 min, token info forever. At 30 s TTL for 3 live calls the cost is 8,640 calls/day = 260k/month if someone is always on the site; with on-demand fetch and a shared cache that only refreshes when requested it is far lower. The monthly budget (500k) is not the constraint; the 500/min limit also is not.

**Vercel Hobby (60 s functions, no sub-daily cron): feasible**, with on-demand fetch plus an in-memory or CDN cache (`s-maxage`, `stale-while-revalidate`). A cold full backfill is 95 sequential-ish calls; with 8 concurrent requests at about 0.3 s each it takes about 5 s, inside 60 s, but do it per asset on demand (a single asset page needs 2 to 4 pools x 3 pages = 6 to 12 calls). The event feed needs all assets' hourly series: serve it from a pre-built static JSON refreshed by the daily cron plus an on-demand revalidation, and compute only the last 48 h live. No state is needed for correctness; state is only needed to store LST rate snapshots (section 4.1) and to keep events stable across deployments (events are re-derived deterministically from the same hourly data, so they will not flicker, except through the 7-day baseline start).

## 7. Attribution and what the data cannot claim

- Attribute: "Data: CoinGecko API (onchain / GeckoTerminal)" on every page and in embeds; LST rates from Solana RPC, Jito Kobe API and Marinade API.
- It is a measurement of DEX pool closes on Solana, not of the redemption value, not of CEX prices, and not of the price an arbitrary-size trade would get. A 15 bp gap on a $0.4M pool is within one trade of noise.
- Cannot claim: USDC's absolute USD peg; any event before the pools' history; bSOL/JupSOL/INF historical fair value as exact; supply or mint/burn flow history; liquidity at past times (`reserve_in_usd` is current only, so the consensus uses same-hour traded volume); USDe's true price behaviour (Solana pools see about 40 % of the CEX move and almost no volume); EURC to better than about 40 bp (FX reference, tied to CoinGecko's EUR rate); WBTC (Wormhole) better than about 12 bp stdev.
- `pool_created_at` shows `2026-05-01` for many old pools (placeholder); do not display pool age. Candle history does reach back further (hour) for those pools.
- Known spoofing: `/tokens/{mint}/pools` and `top_pools` include fake pools with absurd reserves; never auto-select by liquidity.
- The 185-day window was calm. Rule numbers are calibrated, not stress-tested; a real USDC/USDT-class depeg is far outside any tested range.
