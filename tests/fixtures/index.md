# Fixtures index

All captured 2026-12-04 (UTC), raw API responses unless under `_derived`. No credentials inside. Re-create with the scripts in `tools/probe/` (`p*.mjs` fetch, `a*.mjs` analyse).

OHLCV file shape (written by `p4_ohlcv.mjs`): `{pool, asset, partner, dex, fetched, pages[], list:[[ts,o,h,l,c,v],...]}` newest first, `currency=token&token=<asset mint>` so prices are the asset in partner-token units; `v` is in PARTNER token units. Hour files hold the pages merged and de-duplicated by timestamp (before_timestamp is inclusive, so each page repeats one candle).

| path | what |
|---|---|
| `{ASSET}/token_info.json` | `/onchain/networks/solana/tokens/{mint}/info` (decimals, authorities, coingecko_coin_id) |
| `{ASSET}/pools_p1.json`, `pools_vol_p1..3.json` | `/tokens/{mint}/pools` default sort and `sort=h24_volume_usd_desc` (pool discovery; shows the polluted reserve_in_usd) |
| `{ASSET}/ohlcv_{pool8}_day.json` | day candles, `limit=1000` (183 rows) |
| `{ASSET}/ohlcv_{pool8}_hour.json` | hour candles, paged back 3 to 5 pages (about 125 to 185 days) |
| `{ASSET}/ohlcv_*_hour_usdmode_sample.json` | 72 hours with `currency=usd`, proves volume units |
| `{ASSET}/cg_chart_90d.json`, `cg_chart_365d_daily.json` | CoinGecko off-chain `/coins/{id}/market_chart` (hourly 90d, daily 365d); EURC is in EUR, the rest in USD |
| `USDT/` | only token_info, pools, CG charts: USDT shares the USDC/USDT pools; use the USDC files and invert (1/x) |
| `_all/tokens_multi.json` | `/tokens/multi/{12 mints}?include=top_pools` (live price_usd, volume, mcap) |
| `_all/pools_multi.json` | `/pools/multi/{30 pools}` (live price in partner units, reserve, volume m5..h24, transactions) |
| `_all/coin_ids.json` | mint to CoinGecko coin id |
| `_refs/` | bitcoin usd/eur and solana usd: 90d hourly, 365d daily, and `*_range_0601_0830` hourly; `simple_price.json`, `exchange_rates.json` |
| `_chain/accounts_and_supply.json` | getAccountInfo base64 for the 3 SPL stake pools, Marinade state, Sanctum Infinity pool state; getTokenSupply for all 12 |
| `_lst_history/jito_kobe_stake_pool_stats_daily.json` | Jito Kobe API, daily tvl/supply since 2023 (exact JitoSOL rate history) |
| `_lst_history/marinade_msol_price_by_days_ago.json` | Marinade `/msol/apy/{N}d`, N=1..190 (exact mSOL daily price history) |
| `_events/*.json` | extra hourly windows around events seen in CoinGecko daily data (USDe Dec to Feb, cbBTC Jun, mSOL Jun, EURC Dec/Mar) |
| `_mech/` | OHLCV mechanics probes: usd vs token, token side, aggregate errors, depth paging, volume units, response headers |
| `_derived/events_rule_v1.json` | output of the recommended rule over 185 days |
| `_derived/stability_metrics.json` | 30d and 90d stability metrics from the hourly consensus |
