# Parity: independent review of the numbers (correctness, robustness, security)

Reviewer did not build the app. Review only: nothing under `src/`, `messages/`, `tests/` or `tools/` was changed. Throwaway scripts are in `/tmp/parity-review/` (`indep.mjs` is an independent re-implementation of the pipeline that does not import `src/`; `cmp.mjs`, `nm.mjs`, `live.mjs`, `score.mjs` compare it with the API). Data: fixtures (`PARITY_FIXTURES=1`, as of 2026-12-04 02:08 UTC). Live CoinGecko calls used: 0.

Severity: **P0** a wrong number or state shown (or a security issue), **P1** misleading or wrong in a reachable path, **P2** labelling / robustness, **P3** polish. Each finding: file:line, failing scenario, fix, CONFIRMED (reproduced) or PLAUSIBLE (from code reading).

## Summary

- The engine is right. An independent re-implementation from the raw fixture candles gives the same hourly series for all 12 assets: same hours, gaps equal to 0.05 bp (rounding), same flags, same 4 events in the 90-day window and the same 45 near misses. The fair-rate decoding, the reference pools, the price per pool-hour, the volume conversion, EUR/USD, the BTC reference and the back-projection all match `docs/DATA.md`.
- The wrong figures are in the text and state layers around the engine: the event titles in the feeds, the open-event state, stale labelling on embeds, a duration on the home table, one near-miss reason, the per-asset rank in the API, and the "$0" liquidity.
- The stability score that shows 100 for almost every asset is not a bug. It is the honest output of a definition that is about 100 by construction. A discriminating alternative is proposed and computed below (section 2).
- The empty charts on `/asset/jitosol` are not data-related (section 3.1).
- Security is clean (section 5). `npm run check`: 0 errors, 0 warnings. `npm test`: 35/35 pass. `npm run build`: OK.

---

## P0: a wrong number or state shown

### P0-1. Feed and report titles state the deviation from the 7-day normal as the distance from the reference. CONFIRMED
- **Where:** `src/lib/peg/api.js:241` (`eventTitle`), used by `src/lib/peg/feed.js:10,29,47` (JSON Feed title, Atom title and summary) and `tools/report.mjs`.
- **Scenario:** for the mSOL event of 2026-10-12 22:00, `peak_bp` = +19.5 is the deviation from a baseline of −19.4 bp. The consensus gap at the peak (`gap_at_peak_bp`) was **+0.1 bp**. The feed says "mSOL traded 19.5 bp above its fair rate for 2 h", but mSOL traded at its fair rate. The other three titles are wrong in the same way:
  - JupSOL "21.5 bp below its fair rate": it was 30.5 bp below.
  - EURC "43.7 bp below its EUR reference": 47.0 bp.
  - USDe "23.1 bp below its USDC reference": 25.0 bp.

  The summary line under each title ("Peak … from its own 7-day baseline") is correct and contradicts the title.
- **Fix:** say what the number is, e.g. "mSOL moved 19.5 bp above its 7-day normal (gap to fair value +0.1 bp) for 2 h". Alternatively, use `gap_at_peak_bp` with "its fair rate". The UI's `eventLine` ("0.20% off its normal") already does this right.

### P0-2. A single flagged partial hour turns the state into "Event", with no event. CONFIRMED
- **Where:** `src/lib/peg/engine.js:135` (`ongoing || res.partial?.flagged ? 'event'`). It is consumed by `src/lib/view.js:24` (chip, home "N event open" count) and `src/lib/server/badges.js:32` (badge chip).
- **Scenario:** a synthetic fixture bundle where the three USDC/USDT pools print 1.0045 in the current, still-open hour gives `deviation_bp` +35.4. The engine then returns `state: 'event'` with `events: []` (0 ongoing). The UI shows an "Event" chip, the hero says "1 event open" and the badge shows "Event". The rule needs D ≥ 2 complete hours, and the method page says the partial hour "never creates an event". Minutes of trading in an open hour are enough to trigger it.
- **Fix:** use `state = ongoing ? 'event' : partial flagged ? 'watch' : …`. Give `watch` its own chip ("Watching: past the threshold this hour"), or fold it into the zone state. Never use "event" without an event id.

### P0-3. On a snapshot fallback, badges, chart SVGs and per-asset states are not labelled stale. CONFIRMED
- **Where:** `src/lib/server/badges.js:29`, `src/lib/view.js:23` and `src/lib/peg/engine.js:124`. `live.age_hours` is frozen when the payload is computed and never re-aged against the request time.
- **Scenario:** a service whose source throws (429) falls back to the committed snapshot (`stale: true`, snapshot_at 2026-12-04 04:31). `badgeData` then returns `state: 'drift'` / `'par'`, with the note "4 Dec 04:00 UTC", the title "USDC is 0.15% above USDT (drifting)", and no "stale" anywhere in the SVG. The same holds if the snapshot is weeks old. Pages are covered by the layout banner. The badge, the card, the chart SVG (embedded on other sites), `/api/*` `assets[].state` and the feeds are not.
- **Fix:** compute the age at response time: `age = (nowRequest - live.t)/3600 - 1`. Also force `state = 'stale'` whenever `payload.stale`, in `stateOf` and in `badgeData`.

### P0-4. The home "Last event" column shows the span as the duration. CONFIRMED
- **Where:** `src/routes/+page.svelte:154` (`duration((end - start) / 3600)`).
- **Scenario:** the EURC event shows "31 Oct · 13 h" on the table and "9 h" in the events list, the asset page and the feed (9 qualifying hours over a 13-hour span). The others: JupSOL 5 h vs 4, USDe 7 h vs 6, mSOL 3 h vs 2.
- **Fix:** show `last_event.hours`. That field is missing from `summary().last_event` (`api.js:125`), so add `hours: last.qualifying_hours` there. Alternatively, label the span explicitly.

### P0-5. The near-miss reason "a pool that traded under $250" is false when the pool traded $250 to $999. CONFIRMED
- **Where:** `src/lib/peg/rule.js:212-217` (any hour without a consensus becomes `below_volume_floor`, `needed: 250`) and `src/lib/view.js:69`, `messages/en.json` `miss_floor_long`.
- **Scenario:** an hour with one pool at ≥ $250 but < $1,000 has no consensus because of the lone-pool $1,000 floor, not the $250 floor. There are 12 such hours in the fixtures. For example, mSOL 2026-10-13 06:00: the only pool traded $358 and is listed as "1.71% … in a pool that traded under $250". mSOL 2026-11-27 04:00 (shown on the home page "Didn't count" list): the moving pool traded $370.
- **Fix:** add a reason `alone_below_solo_floor` with `needed: SOLO_MIN_USD` when exactly one item has v ≥ 250. Keep `below_volume_floor` only when every item is < $250.

### P0-6. Asset-page liquidity shows "$0" when the liquidity is unknown. CONFIRMED (fixture mode); PLAUSIBLE (live)
- **Where:** `src/routes/asset/[symbol]/+page.svelte:49,218` (`p.liquidity_usd ?? 0` summed, always printed).
- **Scenario:** `/asset/inf` prints "Liquidity $0 · sum of the pools above" while both pools show "—". The fixture `pools_multi` lacks bNcdL9Hy, 8iibPkw7 and GNZEf3uE. Live, the same happens if GeckoTerminal omits a pool or `loadLive` fails (see P1-5). The home table already prints "—" in this case.
- **Fix:** print "—" if any pool's liquidity is null, or "≥ $X (n of m pools)".

---

## P1: wrong or misleading in a reachable path

### P1-1. `/api/asset/{symbol}` reports a wrong `scores.rank`. CONFIRMED
- **Where:** `src/lib/peg/engine.js:157`, with `src/lib/server/service.js:73` computing only `withDeps(symbol)`.
- **Scenario:** the rank is computed among 1 or 2 assets. 11 of 12 asset payloads say `rank: 1` (USDe says 2), while `/api/assets` gives JupSOL 11, EURC 12, and so on. The asset pages don't show it, but the public API does.
- **Fix:** drop `rank` from the single-asset payload, or take it from the all-assets compute.

### P1-2. Single-asset computes lose cross-asset annotations. PLAUSIBLE
- **Where:** `src/lib/peg/engine.js:162-175` run on the `withDeps(symbol)` subset.
- **Scenario:** an LST event that belongs to a market-wide episode shows "Part of an LST episode: mSOL, bSOL, JupSOL, INF" on `/events` and the feeds, but not on `/asset/msol`. `usd_anchor_suspect` disappears from `/asset/pyusd` for the same reason, because USDT and USDe are not computed. The 2026-08-22 episode is outside the 90-day fixture window, so this is not visible today.
- **Fix:** take events and annotations for the asset page from the cached all-assets result. Alternatively, run `groupEpisodes`/`commonMode` on the full set.

### P1-3. The stability score is ≈ 100 by construction, and the "Steadiest" ranking is really a hidden p95 tie-break. CONFIRMED (see section 2)
- **Where:** `src/lib/peg/score.js:35`, `src/routes/+page.svelte:43-47,92`.
- **Scenario:** 30-day scores are 100 / 100 / 100 / 100 / 100 / 100 / 99.8 / 99.8 / 100 / 100 / 99.7 / 97.6. The "Steadiest" order PYUSD, USDe, USDC, USDT, bSOL … is set by `p95_abs_dev_bp`, which the panel does not show. All the bars are full, and the gap between the top and the last-but-one asset is invisible. USDC and USDT are ranked as two items even though they are one pair.
- **Fix:** see section 2. Rank on a discriminating score, show the tie-break, and list USDC/USDT as one pair.

### P1-4. Stability scores are rounded to integers, so 99.5 to 99.9 display as "100". CONFIRMED
- **Where:** `src/routes/+page.svelte:67,92`, `src/routes/asset/[symbol]/+page.svelte:214` (`num(score)` with 0 digits).
- **Scenario:** JitoSOL 99.7 shows as "100", and so do mSOL 99.5 and INF 99.8. A perfect score is shown for assets that were not perfect.
- **Fix:** one decimal, or floor (never round up to 100).

### P1-5. Any failure of a free source takes all 12 assets to the snapshot, and a failed live read is silent. CONFIRMED (code) / PLAUSIBLE (runtime)
- **Where:** `src/lib/server/live-source.js:138-148,158-168` (the Kobe, Marinade (about 33 calls), and RPC reads all run inside one `Promise.all`); `src/lib/peg/fair.js:135` (throws without the Jito history); `src/lib/server/service.js:44` (`live()` swallows errors to `{}`).
- **Scenarios:**
  - The public RPC 429s on Vercel's shared IP after 3 retries, or one Marinade `/apy/{n}d` call fails. `loadBundle(SYMBOLS)` then rejects, and USDC, cbBTC and EURC, which need none of these, are all served from the snapshot.
  - If `loadLive` fails (RPC or pools/multi), supply, liquidity, the off-chain anchor and market value silently become "—" or "$0" while `stale: false`.
- **Fix:** run the LST inputs with `Promise.allSettled` and compute the non-LST assets anyway (mark LSTs unknown). Add a `live_degraded` flag to the payload and show it.

### P1-6. "Stale" age is measured from the hour start, so assets go stale one hour early. CONFIRMED
- **Where:** `src/lib/peg/engine.js:124` (`(now - liveCons.t)/H`), `src/lib/view.js:23`, `src/lib/server/badges.js:29`.
- **Scenario:** the last complete consensus hour is 00:00, which closed at 01:00, and now is 02:08. The age is reported as 2.1 h, so the chip reads "Stale 2 h 8 m" and the badge note "No new close for 2 h 8 m". The last close was 1 h 8 m ago. The definition says "no new hourly close for more than 2 hours".
- **Fix:** for complete hours, `age = now - (t + H)`; for the partial hour, 0.

### P1-7. "N pools agree" prints the number of eligible pools, not agreeing ones. PLAUSIBLE
- **Where:** `src/lib/view.js:60`, `src/routes/events/+page.svelte:54`, `src/routes/asset/[symbol]/+page.svelte:154` (`pl('event_pools', e.max_pools)`).
- **Scenario:** a JitoSOL, cbBTC or USDC event with 3 eligible pools where 2 agree prints "3 pools agree". In the fixtures they coincide. A related case: the USDe event says "2 pools agree", but 4 of its 6 qualifying hours, including the −23.1 bp peak hour, had a single eligible pool.
- **Fix:** use `e.pools.length` (the agreeing pools), and say "up to N".

---

## P2: labelling and robustness

| # | Where | Scenario → wrong output | Fix | Status |
|---|---|---|---|---|
| P2-1 | `asset/[symbol]/+page.svelte:85,93,97,101` | JitoSOL equation says "Median close · 2 pools" while 3 pools are listed: meteora BoeM traded $226 < $250 in hour 01:00. Correct but unexplained | "Median close · 2 of 3 pools (third under $250 this hour)" | CONFIRMED |
| P2-2 | `asset/[symbol]/+page.svelte:69`, home `+page.svelte:146,151` | "est." is printed after the live gap of bSOL, JupSOL and INF, but the current gap uses today's exact on-chain rate. Only history, the normal, the deviation, stability and the fair chart are estimated | Put "est." on "its normal", the chart and stability, not on the current gap/price | CONFIRMED |
| P2-3 | `messages/en.json` `fair_read_note`, used at `asset/[symbol]/+page.svelte:182` | mSOL (Marinade) and INF (Sanctum Infinity) say "stake pools update once per epoch"; DATA.md 4 says both update more often | Per-kind note | CONFIRMED |
| P2-4 | `README.md:21` | "at most 4 [calls] for a single asset page". Measured with the snapshot bundle: cbBTC 6, WBTC 5, USDe 5, USDC 5, JitoSOL 4, plus 2 for `loadLive` (pools/multi + simple/price) on every page. Home cold start is 34 calls, not 32 (32 bundle + 2 live) | Correct the doc: "32 + 2", "4 to 6 + 2" | CONFIRMED |
| P2-5 | `messages` `stale_body` | Fallback banner says "CoinGecko did not answer in time" also when the cause is the RPC, Kobe, Marinade or a missing key | Generic cause, or pass the error class | CONFIRMED (code) |
| P2-6 | `messages` `method_conf` | "single pool … kept out of the stability penalty": the score has no event penalty at all | Remove the clause, or implement it | CONFIRMED |
| P2-7 | `src/lib/view.js:25`, `zones.js:11` | State chips use the absolute gap, not the deviation from normal: JitoSOL "Drift" at −12.9 bp while its normal is −6.1 and dev −6.7 (engine state `normal`); bSOL "−0.10%" is shown with "Par" (−9.9 bp rounds up to the zone edge) | Documented design, but say "Drift = gap, not an alarm" next to the chip; show 3 significant digits near zone edges | CONFIRMED |
| P2-8 | `src/routes/api/asset/[symbol]/+server.js:10` | `/api/asset/jitosol` returns 404 while `/asset/jitosol`, the badges and the charts accept any case | Use `symbolOf(params.symbol)` | CONFIRMED |
| P2-9 | `src/lib/server/service.js:26-33` | The 45 s deadline answers with the snapshot but does not stop the compute. On Vercel the instance is frozen after the response, so the next cold request starts over and can time out again | Persist progress per pool (the CG cache is already per-URL), or lower the deadline to keep the delta path well under 45 s | PLAUSIBLE |
| P2-10 | `src/lib/peg/api.js:120` | `market_value_usd` uses `price?.usd` truthiness; fine today. For USD stables `price.usd` is null, so market value is hidden (correct: no USD anchor on chain) | — | verified |

## P3: polish

- `GapChart.svelte:154`, `FairChart.svelte:56`: the charts are drawn only after hydration (`w > 0`), and SSR emits an empty box. This is the cause of the empty JitoSOL and INF screenshots (section 3.1). Render with a default `viewBox` width on the server.
- `live-source.js:80`: the comment says the 3-day Marinade points are "within a fraction of a bp". Linear interpolation of a daily step function can be about 1 day of growth (≈ 1.4 bp) off. That is harmless for events (7-day baseline), but the comment is wrong.
- `feed.js`: feeds carry no stale flag on a snapshot fallback. `updated` is the snapshot time, which helps.
- `queue.js:71`: expired cache entries are purged only when size > 3000. Each poolDelta URL changes hourly (`limit`), so a long-lived instance holds up to 3000 parsed responses.
- `tools/probe/*.mjs` hard-code `/Volumes/Extra1G/www/solana/.env` (a local path, no secret).
- `url.origin` (Host header) goes into feed and embed links. It is XML-escaped; on Vercel the host is fixed.

---

## 1. Engine against the contract (all verified)

| Check | Result |
|---|---|
| Registry addresses | All 27 pools and the 5 fair accounts appear verbatim in DATA.md 1.1 / 4. Every fixture's `pool` field matches the registry. `fetchMint` = asset mint (USDT pools priced as USDC in USDT and inverted, DATA 1.4) |
| Price per pool-hour | `currency=token&token=<mint>` is used everywhere (`live-source.js:44,96`). References read at candle start + 1 h (`series.js:63`). Re-computed independently: every hourly gap is identical |
| Volume to USD | partner SOL × SOL/USD, BTC × BTC/USD, stables × 1. Sums of hourly token volume equal the day candle exactly (JitoSOL 64,308 SOL; cbBTC 39.4M USDC). Volume uses SOL at the candle start, not +1 h; immaterial |
| EUR/USD | trailing 12 h median of btc_usd / btc_eur (`refs.js:50`). At the fixture `now` it is 1.0815, which my code reproduces |
| BTC reference | `c/BTCUSD(t+1h)` or `c·SOLUSD/BTCUSD`. cbBTC USD 52,485.58 = 0.99938 × 52,518.14 ✓ |
| Fair rates (re-decoded) | JitoSOL 1.3148082525, bSOL 1.3291402171, JupSOL 1.2227655790 (u64 LE @258 / @266; account_type 1; pool_mint @162 decodes to the right mint for all three; epoch 1104). mSOL 1.4218135439 (@512 / 2^32; Marinade API 1.4218135486). INF 1.4673828911 (total_sol_value @0 = 1,840,197,303,785,663 / supply 1,254,067,575,000,242; the INF mint is at @144). All match DATA.md 4 |
| Back-projection | r = 4.7428 %/yr (JitoSOL 30 d, Kobe), matches DATA's 4.74 %. The band uses 90-day figures (mean 3.0, max 7.0 bp); it is labelled on the fair chart and in "History" |
| Consensus / baseline / detector | Identical to `tools/probe/rule.mjs` (the engine's history pruning differs only cosmetically; the window is filtered by time). T and D match DATA 3.2. Side agreement = min(2, n). Cluster gap ≤ 3 missing hours ((Δt/H) ≤ 4) |
| `nearMisses()` | Reproduced independently: 45 of 45 near misses equal (start, hours, peak, reason, volume). Only issue: P0-5 |
| USDC/USDT | One set of pools, USDT = 1/c. Live gap +14.1 / −14.1, baseline ±9.6. The off-chain anchor is labelled. Common mode needs PYUSD, USDT and USDe all at ≥ T on the same side (sign convention consistent: USDC down ⇒ all three positive) |

**Recomputed events** (from raw candles, my code vs API):

| Event | Peak dev | Gap at peak | Baseline | Hours | Volume | Max pools |
|---|---|---|---|---|---|---|
| EURC 2026-10-31 03:00 | −43.7 / −43.7 | −47.0 | −3.3 | 9 / 9 | $255,617 / $255,617 | 1 |
| USDe 2026-10-30 00:00 | −23.1 / −23.1 | −25.0 | −1.8 | 6 / 6 | $832,811 / $832,811 | 2 |
| JupSOL 2026-10-29 18:00 | −21.5 / −21.5 | −30.5 | −9.0 | 4 / 4 | $278,766 / $278,766 | 2 |
| mSOL 2026-10-12 22:00 | +19.5 / +19.5 | +0.1 | −19.4 | 2 / 2 | $442,114 / $442,114 | 2 |

**Recomputed near misses** (sample, all 45 match):

| Near miss | Reason | Peak | Hours | Volume |
|---|---|---|---|---|
| JitoSOL 2026-10-23 11:00 | pools_disagree | +23.9 | 1 h | $8,167 |
| JitoSOL 2026-12-02 04:00 | too_short | +18.1 | 1 h | $25,386 |
| mSOL 2026-11-27 04:00 | below_volume_floor (mislabelled, P0-5) | +20.5 | 1 h | $370 |
| mSOL 2026-12-03 21:00 | too_short | −18.1 | 1 h | $919,973 |

**Recomputed live gaps:**

| Asset | Hour | Inputs | My gap | API | Pools | Volume |
|---|---|---|---|---|---|---|
| JitoSOL (LST) | 01:00 | median close of 2 eligible pools / 1.3148082525 | −12.86 bp | −12.9 | 2 | $182,342 |
| USDC (stable) | 02:00, partial | 14.1 / 15.1 / 14.0 | +14.07 bp | +14.1 | 3 | $28,945 |
| mSOL | 01:00 | | −11.13 bp | −11.1 | | |
| EURC | 02:00 | | −2.94 bp | −2.9 | | |

Prices are consistent: JitoSOL fair = 1.31481 × $68.63 = $90.24, market $90.12. Market value = supply × price: JitoSOL $690.5M, INF $126.2M, cbBTC $166.9M.

## 2. Stability score

It is not a bug. The definition is "share of hours with |consensus − 7-day normal| < T". The normal excludes flagged hours, and T is the alarm threshold calibrated so that almost nothing crosses it. So the score is about 100 by construction: it can only fall below about 99.5 if an asset has events, and it cannot separate PYUSD (p95 1.5 bp) from WBTC (p95 16 bp).

**Proposal: "share of measured hours within ±5 bp (0.05%) of the asset's own 7-day normal".** It is one sentence and one yardstick for all 12. It discriminates, and it is not tuned to the rule's thresholds. Keep the coverage gate (< 30 % not ranked), show p95 beside it, show USDC/USDT as one pair, and add a note that EURC and the BTC wrappers include reference-unit noise (FX / hourly BTC). Alternative with per-class meaning: headroom = 100 × (1 − p95|dev| / T).

Computed on the fixtures (30 d · 90 d):

| Asset | Current (<T) | **Proposed: within 5 bp** | Headroom 100(1−p95/T) | p95 dev bp (90 d) | Coverage 90 d |
|---|---|---|---|---|---|
| PYUSD | 100 · 100 | **100.0 · 99.9** | 90 · 90 | 1.5 | 0.98 |
| USDC/USDT pair | 100 · 100 | **88.9 · 91.0** | 52 · 61 | 5.9 | 1.00 |
| USDe | 100 · 99.4 | **88.3 · 92.7** | 60 · 61 | 5.8 | 0.57 |
| EURC | 97.6 · 97.4 | **32.4 · 39.0** | 21 · 16 | 33.6 | 0.99 |
| cbBTC | 100 · 100 | **81.3 · 84.5** | 83 · 85 | 7.4 | 1.00 |
| WBTC | 100 · 100 | **33.9 · 51.5** | 67 · 71 | 14.4 | 1.00 |
| JitoSOL | 99.8 · 99.7 | **85.5 · 93.6** | 58 · 65 | 5.3 | 0.79 |
| mSOL | 99.8 · 99.5 | **71.6 · 82.2** | 30 · 35 | 9.8 | 0.66 |
| bSOL (est.) | 100 · 99.9 | **84.6 · 91.8** | 52 · 60 | 6.0 | 0.40 |
| JupSOL (est.) | 100 · 99.2 | **80.3 · 81.7** | 47 · 45 | 8.2 | 0.46 |
| INF (est.) | 99.7 · 99.8 | **56.3 · 66.7** | 42 · 47 | 13.3 | 0.54 |

## 3. UI against API

Verified to match the API (sign, unit, rounding, reference):
- home gaps, prices, ruler, "7 at par · 5 drifting", "Last event 33 days ago" (end 31 Oct 16:00 → 4 Dec 02:08 = 33.4 d) and the event lines ("0.44% off its normal");
- asset statement, equation and supply;
- "79 % of hours measured" (JitoSOL coverage 0.786 = 1,698 / 2,160 hours with a consensus: the orca pool's median hourly volume is about $1.8k, so 21 % of hours fail the $250/$1,000 floors; honest);
- "95th percentile deviation 0.05%" (5.3 bp);
- badge gap text;
- "estimated" marks on bSOL, JupSOL and INF (over-applied, P2-2);
- timestamps: all UTC and labelled ("hour starting", "still open"); fixture `now` 2026-12-04 02:08 UTC.

Mismatches are P0-2/3/4/6, P1-4/6/7 and P2-1/2/7.

Badge precedence `stale > event > zone` is implemented consistently in `view.js:22` and `badges.js:32`. Its inputs are wrong in P0-2, P0-3 and P1-6.

### 3.1 Why both JitoSOL charts are empty in the screenshots
The cause is not data. In the API, JitoSOL has 1,698 hourly rows, 553 of them in the last 30 days, with no NaN, null gap or non-finite fair value. Both charts render only when `bind:clientWidth` > 0, which happens after hydration (`GapChart.svelte:154`, `FairChart.svelte:56`). The server sends an empty box of the chart's height. With headless Chrome on the running dev server, `/asset/jitosol` had no `svg.chart` at 9 s and both charts drawn at 15 s (GapChart path 13 kB, FairChart 6.5 kB), with no console error. The INF screenshot is empty for the same reason. `look.mjs` captured the pages before dev-mode hydration finished (`settle()` only waits for `aria-busy`). Fix: P3 (SSR a default-width chart), and have `look.mjs` wait for `svg.chart`.

## 4. Robustness

- **Cold start:** verified. With a fresh snapshot (≤ 30 days old), the 12-asset bundle costs 27 pool deltas (one call each, `limit` = hours since snapshot + 2 ≤ 722), 3 reference range calls and 2 off-chain charts = **32**. Add 2 for `loadLive`, so the home page costs **34**. Delta merge: snapshot candles before `snap.now − 2 h` are kept and fresh rows replace the rest, which is correct given the inclusive/omitted-hour semantics. Older snapshots fall back to the full 111-call backfill. Single-asset counts are in P2-4.
- **Staleness:** pages are labelled by the layout banner. Badges, SVG charts, feeds and API states are not (P0-3). A degraded `loadLive` is never labelled (P1-5).
- **Deadline:** 45 s with `maxDuration: 60` on all 12 server routes. See P2-9.
- **In-flight sharing:**
  - Promise cache per URL and per symbol set. Failures are evicted, not cached.
  - Home `assets()` and `events()` share one compute.
  - 429 / 5xx: 3 retries with 1, 2 and 4 s backoff.
  - The RPC also retries 3 times; Kobe and Marinade do not retry.
- **Input validation:**
  - `[symbol]` uses a whitelist (`symbolOf`). `size`, `theme` and `days` are whitelisted (NaN → 30), and asset-page `range` and `scale` too.
  - SVG text goes through `esc`, and ids are built from `\W`-stripped symbols. Response CSP is `default-src 'none'` with nosniff. No injection path found.
  - Atom escapes `< > & " '`.
- **NaN, Infinity and −0:**
  - Non-finite gaps are dropped by the consensus. An empty EUR median gives NaN, which is dropped.
  - `ref_usd` non-finite becomes null. Formatters print "—" for non-finite values.
  - `formatBp` and Intl with `signDisplay: 'exceptZero'` print no signed zero ("0.00%").
  - Empty series are guarded in both charts.
  - An INF supply of 0 gives a rate of Infinity and a gap of −10,000 bp, which is dropped (unknown).
  - Missing Jito history throws for all 12 assets (P1-5).

## 5. Security (counts only, key never printed)

- `npm run build`: grepping `.svelte-kit/output/client`, `.vercel/output` (including static) and `.svelte-kit/output/server` for the real key value gives 0 files each; for `CG-`, 0.
- `git log -p --all`: 0 lines contain the key value and 0 contain `CG-`. The only `KEY =` assignments in history are a test dummy and probes that read the key from `../.env` at run time. `git grep` for the key: 0.
- `tests/fixtures` and `src/lib/server/snapshot`: 0 files contain the key or `CG-`.
- The `SOLANA_RPC_URL` value (76 chars) is in neither the client output nor git history. `.env` is git-ignored.
- The key travels only in the `x-cg-pro-api-key` header (`client.js:32`). Error messages carry only the path. The key is imported from `$app/env/private` in a server-only module.

## 6. Commands

- `npm run check`: 0 errors, 0 warnings (6,170 files).
- `npm test`: 35 tests, 35 pass, 0 fail (25 s).
- `npm run build`: success (adapter-vercel output written).
- The working tree is clean after all runs.

---

## Resolution

Every finding, as **fixed**, **changed** (fixed differently from the suggestion) or **left** (on purpose), with the reason.

| # | Status | What was done |
|---|---|---|
| P0-1 | fixed | `eventTitle` gives the gap to the reference at the peak hour and the move from the 7-day normal separately ("mSOL: Minor event, 2 h. At its fair value at the peak hour, 0.20% above its 7-day normal"). The same applies to the feed summaries and `tools/report.mjs`, and the 4 titles are tested. |
| P0-2 | fixed | The state is `event` only with an open event (D hours). A flagged open hour, or a complete hour past T, is `watch` (shown by its zone). There is a test with a synthetic flagged partial hour. |
| P0-3 | fixed | Staleness is decided when the response is served (`reage`). Every reading in a snapshot answer is `stale`, and badges, chart SVGs, API states and feeds say so, with the snapshot's age. |
| P0-4 | fixed | `last_event.hours` holds the qualifying hours (`span_hours` is kept too), and the home column shows it. |
| P0-5 | fixed | A new reason, `alone_below_solo_floor` (`needed` 1,000), applies when exactly one pool traded $250 or more. A mixed run is `thin_volume`. The total is still 54, and the 10 differences from `indep.mjs` are these renames only. |
| P0-6 | fixed | Liquidity, supply and market value are null with a reason code (`unknown`) and show "—" plus the reason, never $0. |
| P1-1 | fixed | Every endpoint reads one cached full computation, and a test checks that `/api/asset/*` has the same `scores` (rank included) as `/api/assets`. |
| P1-2 | fixed | Same cause and fix as P1-1. The asset payload also carries `common_mode` for PYUSD/USDT/USDe, and events and annotations are tested equal to `/api/events`. |
| P1-3 | changed | Replaced by hours at par (see REVIEW-design F1), with p95 \|gap\| shown, and USDC/USDT not ranked. |
| P1-4 | fixed | One decimal, rounded down, so 99.96 shows 99.9, never 100. Tested. |
| P1-5 | fixed | Jito, Marinade and RPC run with `allSettled`. Without RPC, the LSTs are unknown with a note and the other 7 are computed. Without Jito or Marinade history, the asset falls back to an estimate and says so. `loadLive` failures show as `degraded` with a banner. Tested. |
| P1-6 | fixed | A complete hour's reading is dated at its close (`read_at = t + 1 h`) and re-aged at serve time. Stale means more than 2 h after that. Tested. |
| P1-7 | fixed | `agreeing_pools` is the most pools that agreed in one qualifying hour. The copy says "up to N pools agree in an hour". |
| P2-1 | fixed | "Median close · 2 of 3 pools traded $250+ this hour". |
| P2-2 | fixed | `est.` was removed from the live gap and price and moved to "its normal", the chart legend, the fair chart and the score. |
| P2-3 | fixed | A note per kind: stake pools, Marinade, Sanctum Infinity. |
| P2-4 | changed | The README now says 32 + 2 for a cold start. An asset page no longer computes on its own: it reads the shared full computation, because a single-asset computation (4–6 + 2) gave the wrong rank and annotations (P1-1/P1-2). |
| P2-5 | fixed | The stale banner names the cause (CoinGecko, timeout, no source, RPC, other). |
| P2-6 | fixed | The penalty clause was removed from `method_conf`. The ranking has no event penalty. |
| P2-7 | changed | The zone is decided on the displayed value (−9.9 bp is Drift), and `/method` says zones never trigger anything. No third decimal was added. |
| P2-8 | fixed | `/api/asset/{symbol}` accepts any case. Tested. |
| P2-9 | left | The deadline still answers with the snapshot while the compute continues. The in-flight promise is shared, so a warm instance reuses it. Persisting partial progress is a larger change than this pass. |
| P2-10 | verified | Nothing to change. |
| P3 charts SSR | fixed | See REVIEW-design F2. |
| P3 Marinade comment | fixed | The comment now gives the interpolation error (about 1 day of growth). |
| P3 feeds stale | fixed | The feed title says "(stale)", `_parity.stale` is set, and a stale feed is cached briefly. |
| P3 queue purge | left | The cache is bounded at 3,000 entries, with expired entries purged first. It is fine for a hackathon instance. |
| P3 probe paths | left | Local research tools. They hold no secret. |
| P3 url.origin | left | It is escaped, and the host is fixed on Vercel. |

Re-verification on the fixtures:
- `indep.mjs` against a fresh API dump (`/tmp/parity-review2`): same hours for all 12 assets, max Δgap 0.00, Δbase and Δdev ≤ 0.05, 0 flag differences.
- Near misses: 54, the same count per asset. The only differences are the P0-5 reason names.
- The 11 reference events still reproduce (`tests/rule.test.js`).
- Security: the key is in 0 files of the build output, the sources, the tests or the diff, and 0 files contain `CG-`.
