# Product

<!-- impeccable:product-schema 1 -->

> Written from the design brief without a live interview (the design agent ran unattended, as a subagent with no
> way to ask). Facts marked *(inferred)* come from the brief or the sibling projects, not from a confirmed
> answer; change them freely.

## Platform

web

## Stack

SvelteKit 3 + Svelte 5 runes, Tailwind 4 (`@theme` in `src/app.css`), Paraglide (English first, Spanish second,
auto-detected), `@lucide/svelte` icons, JS + JSDoc. Same house rules as the siblings `../real-value/` and
`../hindsight/` and `/Volumes/Extra1G/www/tutoriales-para-ia/svelte.md`: a `grid h-dvh` frame, URL-driven state,
semantic colour tokens switched under `.dark` with no `dark:` utilities. Dev port 5640. Public repo, everything in
English (code, names, README); Spanish is the second UI language.

## Users

1. **People who hold or route through pegged assets on Solana**: DeFi users parking value in USDC/USDT/PYUSD/USDe,
   LST holders (JitoSOL, mSOL, bSOL, JupSOL, INF), treasurers and integrators who hold wrapped BTC. Their question:
   "is the thing I hold still worth what it says, and has it slipped before?" They check occasionally, and urgently
   when a rumour goes round on X *(inferred)*.
2. **Writers and analysts** (newsletters, research threads, protocol forums) who need a citable number and a small
   graphic: an embeddable badge or chart and a stable link to an event *(inferred)*.
3. **The hackathon judges** (CoinGecko × Solana "Long Tail", Analytics, Data & Media). Their lens: "is the insight
   original and accurate, and would people share it?" They score usefulness, CoinGecko data at work, execution,
   Solana integration, and design/demo in a 3-minute video. They will check one gap against CoinGecko and one LST
   fair value against the stake pool account.

## Product Purpose

Parity watches 12 assets on Solana that promise to be worth the same as something else, and shows how far each one
drifts from that promise:

| Group | Assets | Reference |
|---|---|---|
| USD stables | USDC, USDT, PYUSD, USDe | USDC at par (on chain the USD stables can only be measured against each other; USDC itself is shown as the USDC/USDT pair, with CoinGecko's off-chain USD price beside it) |
| EUR stable | EURC | EUR (EUR/USD reference rate) |
| Wrapped BTC | cbBTC, WBTC | BTC |
| Liquid-staked SOL | JitoSOL, mSOL, bSOL, JupSOL, INF | on-chain fair value: the SOL each token is redeemable for, read from its stake pool account |

Surfaces:

1. **Home**: a live ranking of all 12 with gap, liquidity and a 30/90-day stability score.
2. **Depeg events**: history detected by a published rule (rule v1 in `docs/DATA.md`: distance from the asset's own
   7-day median, minimum duration, at least two pools agreeing and a volume floor, so single-trade wicks don't
   count). The market is quiet: 11 events in 185 days across all 12, so the home leads with the live gap table and
   the stability ranking, and events come after.
3. **Asset page**: gap over time with events marked; for LSTs, market price against on-chain fair value; pools
   used, method, on-chain supply.
4. **Embeds and feeds**: SVG badges and small charts for newsletters and blogs; an event feed in JSON and RSS.

Success: a holder sees in one glance that nothing is wrong (or that something is, and since when); a writer embeds
a badge or links an event; a judge checks a number and it holds.

## Positioning

Peg trackers show a price next to 1.00. Parity measures every asset **against what it is actually redeemable
for**, and for LSTs that reference is read from the stake pool account on Solana, not assumed. Events are not
"the price dipped once"; they are detected by a rule that is printed on the page, so anyone can check why something
counts and why a wick didn't. Small gaps are shown at their real size, with their noise band, so drama is earned.

## Operating Context

- No wallet, no sign-in. Read-only, public pages, shareable URLs.
- Data: CoinGecko onchain (token prices, pools, liquidity, OHLCV; ~6 months daily, ~40 days hourly) and Solana RPC
  (stake pool accounts for LST fair rate, token supply). The data contract is `docs/DATA.md` (owned by the data
  work, not by design).
- Known data traps (from the approved plan): the top USDC pool by volume can be an exotic pair, so reference pools
  are chosen per asset; candle wicks on stables (0.959–1.035) must not count as events; 5-minute candles are sparse.
- Embeds live in other people's pages (newsletters, Substack, Notion, GitHub READMEs, forum posts), often in a
  light theme and at small sizes.

## Capabilities and Constraints

- English UI, Spanish second.
- CoinGecko attribution wherever its data is shown; Solana RPC named as the source of fair value and supply.
- Light and dark themes; badges need both and must also survive being shown on an unknown background.
- Every computed value must be reproducible from what the page states (method, pools, rule).
- Undecided: the exact event rule parameters (threshold, duration, volume) and the stability score formula; the
  update cadence the free API tier allows; how fair value is interpolated between on-chain reads *(owned by
  `docs/DATA.md`)*.

## Brand Commitments

- Name: Parity. Working line *(inferred)*: "What it says vs what it's worth."
- Must not look like the siblings: not Hindsight (analyst research note, Archivo + Fragment Mono, plum band,
  blue/vermilion), not Real Value (light neutral, Hanken Grotesk, green accent). Not a generic dark crypto
  dashboard: no neon, no glow, no green/red ticker look.

## Evidence on Hand

No users or testimonials yet. The data work (`docs/DATA.md`) backfilled 185 days and found 11 events across the 12 assets. All figures in comps are
**sample figures** and are labelled as such. Reference sample values used in the comps (from the brief): JitoSOL
market ≈ $90.15 vs fair 1.31481 SOL × $68.66 = $90.27 (−0.14 %); USDT ≈ −0.05 % against USDC; USDe ≈ +0.2 %; EURC ≈ 1.0784 vs
EUR/USD 1.0810 (−0.24 %).

## Product Principles

1. **The reference is part of the number.** A gap is never shown without saying what it is measured against.
2. **Tiny is normal; drama is earned.** Normal noise is drawn as normal. Only the published rule makes an event.
3. **Show the rule, show the method.** Thresholds, pools and fair-value sources are on the page, not in a doc.
4. **Measured and estimated look different.** Interpolated or stale values are never dressed as fresh readings.
5. **Made to be cited.** Every asset and event has a stable URL, a badge and a feed entry.

## Accessibility & Inclusion

WCAG 2.2 AA text contrast in both themes. Direction of a gap is carried by sign and position first, colour second;
severity by label and shape, never colour alone. Reduced motion respected. Every chart has a table twin. Badges
carry their full reading in `<title>` / alt text.
