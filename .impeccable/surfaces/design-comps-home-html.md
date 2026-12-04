---
version: 1
slug: "design-comps-home-html"
primary_target: "design/comps/home.html"
related_targets: ["design/comps/asset-jitosol.html","design/comps/asset-usdt.html","design/comps/badges.html"]
---

## Scope

Parity's public web app: home (`/`, ranking of 12 with a Persuade hero), asset page (`/asset/[slug]`), event history (`/events`, `/events/[id]`), embeds (`/badge/[slug].svg`, `/chart/[slug].svg`) and feeds (`/events.json`, `/events.rss`). Mode: Operate/Read for the ranking, asset and event pages; Persuade for the home hero only; badges are fixed-size images that live inside other people's pages. Comps: `design/comps/`.

Audience: holders of Solana stables, wrapped BTC and LSTs checking "is it still worth what it says?"; writers who embed a badge or cite an event; hackathon judges checking one number against CoinGecko and one fair value against the stake pool account.

## Direction contract

THESIS: Parity reads like a clinical observation chart for pegs: every gap is plotted as an observation on a zoned scale around par, where colour bands say how far is normal and a published track-and-trigger rule, not a single reading, raises an event. Refuses the category default: a dark price dashboard with green/red tickers and auto-scaled sparklines that turn noise into drama.

OWN-WORLD: Cool chart-stock ground (#eef1f6) with white sheets; ink indigo-black text; measured values in ballpoint indigo (#3a4cc4), references and estimates in warm pencil graphite (#857a62); severity as observation-chart zones: butter (drift), apricot (strain), rose-magenta (break), drawn as background bands, never as line colour. Atkinson Hyperlegible Next for everything, tabular figures in columns; Atkinson Hyperlegible Mono only for addresses and code. The "=" mark is the logo and the severity glyph: aligned, offset, further offset, then "≠".

STORY: The visitor reads "Is it worth what it says?" with the live answer (6 of 12 at par, 6 drifting, no event open) and the steadiest-assets ranking beside it, sees all 12 as dots on one zoned ruler, scans the ranked table, opens JitoSOL to see market price against the SOL its stake pool holds, opens USDT to see one event bracketed by the rule with the wick that didn't count, and copies a badge.

FIRST VIEWPORT: Home at 1440: top bar (= Parity, Assets, Events, Embed, Method, EN/ES, theme). Left, the question at 56px and the live answer line with two actions (See all 12, Event feed); right, "Steadiest, last 30 days": the top five by stability with meters, the least steady, and one line saying when the last event was (the market is quiet: 11 events in 185 days, so the home leads with the gap table and stability, never with events). Full width under it, the Parity ruler: one horizontal zoned axis from −2 % to +2 % with all 12 assets as labelled dots. The ranked table begins at the fold.

FORM: Clinical observation (track-and-trigger) chart, candidate 6 of 7 on the grounded list. seed:2691fb78c89f7c3d. Raises: symmetry law, par is the centre line everywhere and below always sits left or down (dance score); one fixed scale for all small multiples, never auto-scaled per asset (botanical folio); exact durations right-aligned on every event and stale reading (cassette j-card); one-word state names used identically in UI, badges, feed and Spanish (transit status board); hierarchy by type scale and space, no card chrome around single facts (type specimen). Competitive alternate kept: claim-and-proof monochrome product page (every headline sentence links to the rule or data that proves it, adopted as a rule for the hero).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

Stability score formula details (`docs/DATA.md`); event rule v1 is settled there (relative to each asset's 7-day baseline); refresh cadence on the free API tier; how INF's fair value is sourced (Sanctum Infinity pool, not an SPL stake pool).
