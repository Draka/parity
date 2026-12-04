# Parity: independent design review

The reviewer did not build the app. This is a review only: nothing under `src/`, `messages/`, `tests/` or `tools/` was changed.
Data comes from fixtures (`PARITY_FIXTURES=1`, as of 4 Dec 02:08 UTC) on the dev server at :5640. Screenshots are in
`tests/screenshots/review/` and the throwaway probe scripts in `/tmp/parity-review/` (`shoot.mjs`, `hyd.mjs`, `audit.mjs`,
`wide.mjs`, `badgeshot.mjs`). This review covers design, copy and charts. For the numbers themselves, see
`docs/REVIEW-numbers.md`. Where the two overlap, this file links to it rather than repeating it.

The review used two skills: `impeccable` (critique and audit) and `dataviz`. It checked 1440 and 390, light and dark, and EN and ES.

> Run note: during the review, the dev server went to HTTP 500 on every route twice. Each time, `npm run check` (run by
> the parallel reviewer) rewrote `src/lib/paraglide/messages.js` with a CLI-compiled import that the running Vite
> plugin can't resolve (`Cannot find module 'virtual:paraglide/…/messages/_index.js'`). The server was restarted with the
> documented command. See F22.

---

## Verdict

The idea is right for the Analytics lens. "Measured against what it's redeemable for, read on-chain, with a printed
rule" is original, and the asset page tells that story well: the equation strip, the gap chart with its normal band,
the near misses and their reasons. Three things undercut it in the first 10 seconds a judge spends on the home page:

1. The **Steadiest** panel shows five 100s and a 98, so the first ranking on the page tells the judge nothing.
2. **"5 drifting"** is mostly structural basis. USDC and USDT are counted twice, as two drifting assets, for one pair
   basis, and the LSTs sit inside their own normal band. The headline sounds an alarm that the rule itself says is not there.
3. Charts are **client-only**. Before hydration, or without JS, the asset page shows empty boxes, and the team's own
   screenshot pipeline has already captured that.

Fix those three, plus the reference on the inline badge, and the demo story holds together: "7 at par, 3 a little off par as usual, 1 pair at its
usual basis, 0 events; PYUSD spent 100 % of hours at par, INF 17 %".

---

## Scores

### Impeccable critique (home, JitoSOL, USDC/USDT, EURC)

`⚠️ DEGRADED: single-context (delegated read-only run)`. Assessment A was done in this context before the detector
ran. Assessment B is the detector on the sources plus URL scans at 1440×900 and 390×844. No live overlay was injected,
no snapshot was saved, and `Questions skipped: delegated run`.

| # | Heuristic | Score | Key issue → next point |
|---|---|---|---|
| 1 | Visibility of system status | 3 | as-of stamps, "Sample figures", stale state are good; charts blank until hydration (F2) |
| 2 | Match system / real world | 3 | plain sentences; "Drift" names a structural basis as movement (F3, F4) |
| 3 | User control and freedom | 2 | no nav and no language switch under 760 px (F9) |
| 4 | Consistency and standards | 2 | 2 vs 3 pools, 13 h vs 9 h, "wobble" vs "Minor event", casing, ES number formats (F7, F10, F11) |
| 5 | Error prevention | 3 | read-only; boundary rounding shows "−0.10 % Par" (F13) |
| 6 | Recognition over recall | 3 | zones labelled, legends present; stability meaning has to be remembered (F1) |
| 7 | Flexibility and efficiency | 3 | feeds, API, embeds, table twins, keyboard on charts |
| 8 | Aesthetic and minimalist | 3 | calm, specific world; label collisions, stripes on every sparkline (F12) |
| 9 | Error recovery | 3 | stale/no-reading states exist; `/embed` on a phone has no way to copy (F8) |
| 10 | Help and documentation | 4 | `/method` is exemplary: the rule, calibration, known misses, what the data can't claim |
| **Total** | | **29/40** | **Good** |

**Design specificity:** authored. The observation-chart thesis (zone bands, pencil reference, `=`/`≠` glyph, printed
rule) could not be moved onto another product unchanged. The risks are in data semantics, not in the look.

**Cognitive load:** 2 of 8 checks fail, which is moderate. The home table has 10 columns, and the decision point "which asset needs
attention" is blurred by F3/F4.

**Personas.** *Holder checking USDC*: sees "USDC +0.14 % Drift" on home and on the inline badge, with no "vs USDT".
That reads as a depeg. *Writer embedding a badge on a phone*: the Copy buttons are off-screen (F8). *Judge checking
one number against CoinGecko*: the feed says "43.7 bp below its EUR reference", but the gap to the reference was 47 bp (F6).

### Impeccable audit (home, `/asset/jitosol`, `/embed`)

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 3 | WCAG AA contrast passes everywhere checked (muted 5.8:1, zone inks ≥ 6:1, dark ≥ 6.7:1); landmarks, `lang`, alt OK; table twins; small targets (F21) |
| 2 | Performance | 3 | charts mount after hydration with a 50 px height jump per chart (F15) |
| 3 | Theming | 3 | full token system, dark mode is its own palette; 2 hard-coded colours, 5 off-scale radii (detector) |
| 4 | Responsive | 2 | `/embed` overflows to 1272 px at 390 (F8); nav hidden on mobile (F9); vertical ruler labels drift into the wrong zones (F12) |
| 5 | Implementation integrity | 3 | coherent system; count and casing drift between components (F7, F10) |
| **Total** | | **14/20** | **Good** |

### Detector output (`impeccable detect --json`)

- **Sources** (`src/routes`, `src/lib/ui`, `src/lib/charts`, `src/app.css`): exit 0, 22 advisories: 15
  `design-system-font-size`, 5 `design-system-radius` (`app.css:133` 6px, `:138` 5px, `:213` 2px, `:253` and `:293` 11px),
  2 `design-system-color` (`embed/+page.svelte:75` `#0d1020`, `app.css:313` `rgb(13 16 32/.5)`). These are token
  drift, not defects; add the steps to DESIGN.md or snap to them.
- **`/` 1440**: `line-length` (table intro `#all p`), 6× `tiny-text` (`.cov` "79 % of hours measured", 11 px),
  `nested-cards` (`div.thr`, the threshold table inside the rule sheet). **`/` 390**: `nested-cards`, `straggler`.
- **`/asset/jitosol` 1440 and 390**: `tiny-text` (GapChart near-miss `tspan`), 2× `straggler` (side panel `dd`).
- **`/embed` 1440**: 4× `nested-cards` (`.preview` inside `.sheet.panel`). **`/embed` 390**: the same 4, plus
  `body-text-viewport-edge`, which is the symptom of F8.
- False positives: `nested-cards` on `/embed` (a preview stage is meant to show the badge on a ground) and on the rule
  sheet (a data table, not a card). The `tiny-text` for `.cov` is real at 11 px; raise it to 12 px.

---

## Findings

Severity: **P0** blocks the demo story or states something false at the top of the home page; **P1** misleading or
broken on a reachable path; **P2** inconsistent or rough; **P3** polish.

### P0

#### F1 · P0 · The stability score is ≈ 100 for 11 of 12 assets, so "Steadiest" and the stability column say nothing (known issue 2)
- **Where:** `/` "Steadiest, last 30 days" and the table's Stability column (`src/routes/+page.svelte:42-47`, `:151`,
  `:172`); `/asset/*` "Size and record" (`src/routes/asset/[symbol]/+page.svelte`); score in `src/lib/peg/score.js`.
- **What:** PYUSD, USDe, USDC, USDT and bSOL show **100**, and EURC, the "least steady", shows **98**. `?sort=stability` sorts a column of
  100s. Screenshots: `home-1440-light.png`, `homefold-1440-dark.png`, `home-390-light.png`.
- **Cause:** the score is the "share of hours within T of the asset's own 7-day normal". T is the *alarm* threshold,
  calibrated so that almost nothing crosses it, so the score is about 100 by construction. Measuring against a trailing normal
  also absorbs any persistent discount: an asset that slid steadily to −1 % would still score 100. The order shown is
  really the hidden p95 tie-break (see `REVIEW-numbers.md` P1-3, P1-4).
- **Why it matters:** this is the first ranking a judge reads, and it is the shareable claim ("X is the steadiest"). Five
  ties at 100 read as broken, or as a metric chosen to look good.
- **Fix:** rank by the question the page asks. **"Hours at par: the share of measured hours, last 30 days, in which the
  market price was within 0.10 % of what the token is redeemable for."** It uses the same Par zone as the chips,
  the ruler and the charts, so there is no new concept. Use p95 |gap| as the tie-break and show it beside the score. Computed
  on the fixtures (30 d):

  | Asset | Now | **Hours at par** | p95 \|gap\| | Note |
  |---|---|---|---|---|
  | PYUSD | 100 | **100 %** | 1.9 bp | |
  | cbBTC | 100 | **96 %** | 8.5 bp | |
  | USDe | 100 | **94 %** | 10.1 bp | coverage 41 % |
  | bSOL | 100 | **79 %** | 11.1 bp | est. |
  | JitoSOL | 99.8 | **73 %** | 12.8 bp | |
  | JupSOL | 100 | **69 %** | 14.3 bp | est. |
  | mSOL | 99.8 | **66 %** | 17.3 bp | |
  | WBTC | 100 | **51 %** | 25.7 bp | reference ±12 bp |
  | EURC | 97.6 | **50 %** | 32.8 bp | reference ±40 bp |
  | INF | 99.7 | **17 %** | 27.3 bp | est.; trades ~0.18 % under fair |
  | USDC / USDT | 100 / 100 | *not ranked* | — | relative pair, see F3 |

  The copy changes are:
  - **Panel title:** "Most often at par, last 30 days" (ES "Más veces a la par, últimos 30 días").
  - **Meter:** a 0 to 100 % bar with "100 %" written beside it, with p95 in muted text ("p95 1.9 bp").
  - **Footer line:** "Share of measured hours within 0.10 % of what it's redeemable for. USDC and USDT are a pair, so
    they're not ranked. EURC and WBTC include their reference's own noise."
  - **Table column:** "At par" / "30 d · 90 d".
  - **Asset page:** "At par 73 % of measured hours (30 d) · p95 0.13 % · 79 % of hours measured".

  If the team prefers a steadiness metric to an at-par metric, `REVIEW-numbers.md` §2 gives "within 5 bp of its own
  normal". It also discriminates, but it needs a new yardstick that the page never draws, and it keeps the blind spot to slow
  drifts. Either way, don't round 99.5–99.9 up to "100".

#### F2 · P0 · Charts render nothing until hydration, so the asset page shows two empty boxes (known issue 1)
- **Where:** `/asset/*`: `src/lib/charts/GapChart.svelte:153-155,253`, `src/lib/charts/FairChart.svelte:55-56,79`;
  also `Ruler.svelte:84-85,147` on `/`.
- **What:** every chart is gated on `{#if w > 0}` with `bind:clientWidth`, so the server HTML contains only
  `<div style="height:378px">` and `<div style="height:240px">` (verified with `curl`: 0 `svg.chart` in the SSR HTML).
  Before hydration, or when JS is slow, blocked or broken, both cards are empty. `tests/screenshots/jitosol-1440-light.png`
  shows exactly this. **Once hydrated, all 12 asset pages render both charts** (5 LSTs: gap and fair; 7 others: gap only)
  at 1440 and 390, in light and dark, with no console errors (`/tmp/parity-review/hyd.mjs`; time to the first `svg.chart`
  0.6 to 3.1 s on the warm dev server). Re-shot: `review/jitosol-1440-light.png`, `review/jitosol-1440-dark.png`,
  `review/jitosol-390-*.png`.
- **Why it's intermittent:** `tests/look.mjs`'s `settle()` sleeps a fixed 3.5 s and only waits for `[aria-busy]`. The first
  hit on a cold dev route compiles for longer than that.
- **Why it matters:** the gap chart is the product. A slow demo machine, a reader with JS off, a link-preview crawler or a
  failed client bundle all get a page of empty boxes.
- **Fix:**
  1. SSR the charts. Initialise `w` to a nominal width (806 for the desktop column) and drop the `w > 0` gate, so the server
     sends a full SVG that the client re-measures. Alternatively, put `<img src="/chart/{slug}.svg?days={range}">` in the
     placeholder, since that endpoint already exists and draws the same zoned scale.
  2. Make the placeholder height match the rendered height (F15).
  3. In `look.mjs`, wait for `document.querySelectorAll('svg.chart').length` (or a `data-hydrated` flag) as well as `aria-busy`.

### P1

#### F3 · P1 · USDC and USDT appear as two drifting assets for one pair basis, and the off-chain anchor never reaches the home page (known issue 5)
- **Where:** `/` hero counts, ruler, table rows 2–3, Steadiest panel (`src/routes/+page.svelte:30-35`, `Ruler.svelte`);
  badges (`src/lib/badge.js`). Screenshots: `home-1440-light.png`, `usdc-1440-light.png`, `usdt-1440-dark.png`,
  `badges-on-white.png`.
- **What:** USDC shows **+0.14 % Drift** and USDT **−0.14 % Drift**. They are mirror images of the same three pools; their
  own 7-day normal is +0.10 % / −0.10 %, so the current reading is inside its normal band. The hero says "5 drifting",
  and 2 of the 5 are this one pair. `/api/assets` already ships `pair.note` and `pair.anchor` (CoinGecko off-chain: USDC
  $0.9991 = −9.3 bp, USDT $0.9986 = −13.8 bp), but `+page.svelte` never reads `pair`. The anchor appears only on the
  two asset pages, as a sentence. `/method` promises "Parity shows one pair, with each coin's own off-chain USD price
  beside it", and the home page doesn't do that.
- **Why it matters:** "USDC drifting" is the one headline guaranteed to be screenshotted and shared, and it's wrong in the sense
  that matters: nothing moved. It also costs credibility with any judge who knows USDC/USDT.
- **Fix:**
  - **Table:** one row, "USDC ↔ USDT, pair". Gap: "USDC +0.14 % vs USDT". Chip: computed from the deviation to its own
    normal, so "Usual basis" (Par styling, `=` glyph) unless the deviation passes T. Second line, muted:
    "Off-chain (CoinGecko): USDC $0.9991 · USDT $0.9986 · sanity only".
  - **Ruler:** one hollow, paired marker, or a bracket from −0.14 to +0.14, labelled "USDC/USDT pair basis". Don't draw
    two solid dots.
  - **Hero counts:** count the pair once and separately: "7 at par · 3 drifting · 1 pair at its usual basis · no event open".
  - **Common-mode note:** PYUSD and USDe are measured against USDC, and `common_mode` exists in the API. Show a one-line note
    in the "US dollar" group header and on the PYUSD/USDe pages: "Measured against USDC. If USDC itself moves,
    these move together; Parity annotates that as 'USDC anchor suspect'." Raise it to a banner when `common_mode` is
    non-empty.
  - **Badges:** see F5.

#### F4 · P1 · "Drifting" in the hero is driven by structural basis that each asset's own rule calls normal
- **Where:** `/` hero chips (`+page.svelte:30-35`, `src/lib/view.js` `stateOf`); state chips on every page and badge.
- **What:** none of the "5 drifting" is outside its own normal range. The deviation from the 7-day normal, against T, is:
  USDC +4.5 / USDT −4.5 bp (T 15; the pair, F3), JitoSOL −6.7 bp (T 15; normal −0.06 %), mSOL −4.0 bp (T 15; normal
  −0.07 %) and WBTC +8.5 bp (T 50; normal +0.10 %). LSTs routinely trade a few bp under stake-pool value (the unstake
  delay), so they flicker across the 0.10 % Par/Drift edge every day. The JitoSOL gap chart shows this: the line
  hugs the −0.10 % edge for 30 days (`review/jitosol-1440-light.png`).
- **Why it matters:** the page's thesis is "drama is earned". The first status line spends drama the rule didn't award.
- **Fix:** keep zones as the "how far from what it's worth" answer (DESIGN.md), but split the count by what changed:
  "7 at par · 5 off par, all within their usual range · no event open". Alternatively, add "as usual" to the chip when |deviation| < T/2
  ("Drift · usual"). In the table, show the normal beside the gap in muted text: "−0.13 % (usual −0.06 %)".

#### F5 · P1 · The inline badge doesn't name its reference, and estimated data loses its `est.` tag on badges
- **Where:** `/badge/<sym>.svg?size=inline` (`src/lib/badge.js:139+`); `size=card` for bSOL, JupSOL and INF.
- **What:** the inline badge reads "**= USDC | +0.14% drift**". There is no "vs USDT (pair)", and no "vs fair value" for LSTs.
  DESIGN.md says "Do name the reference … on every badge". The card names it, the inline badge (the README one) doesn't.
  On estimated LSTs, the card draws pencil dashes but has no `est.` tag, and the inline badge has no mark at all. Screenshots:
  `badges-on-white.png`, `badges-on-black.png`.
- **Why it matters:** an inline badge is pasted into someone else's sentence without context. "USDC +0.14 % drift"
  in a README reads as a depeg.
- **Fix:** add the reference to the right-hand segment: "+0.14 % vs USDT · pair", "−0.13 % vs fair value",
  "−0.03 % vs EUR". Grow the width to fit, since it's already computed per asset. Append "est." to the value on bSOL, JupSOL
  and INF, in both sizes. Put the reading in the snippet `alt` too (it is static: "USDC against USDT, live, from
  Parity").

#### F6 · P1 · The feed headline gives the deviation from the normal as the distance to the reference
- **Where:** `/feed.json`, `/feed.xml` (`src/lib/peg/api.js` `eventTitle`, `src/lib/peg/feed.js:10-34`). Confirmed
  independently of `REVIEW-numbers.md` P0-1.
- **What:** the feed says "EURC traded **43.7 bp below its EUR reference** for 9 h". In the series, the gap to the reference at the peak hour is
  **−47.0 bp**; −43.7 bp is the deviation from the 7-day normal (−3.3 bp). The feed also says severity **"wobble"**, and
  the UI says **"Minor event"**. The events tables label the same number "Peak" with a signed %, next to a gap chart
  whose lowest point is −0.47 %.
- **Why it matters:** the feed is the "would people share it" surface, and a judge cross-checking one number gets a mismatch.
  DESIGN.md also requires identical state words in the UI, badges, feed and Spanish.
- **Fix:** title the event "EURC traded 0.47 % below the euro, 0.44 % off its usual, for 9 h (single pool)". Map
  `wobble/depeg/major` to the UI words "Minor event / Depeg / Major". Rename the tables' column "Peak, off normal", or show
  both values ("−0.47 % · 0.44 % off normal").

#### F7 · P1 · Counts and durations disagree between components (known issue 3)
- **Where and what:**
  1. **Pools.** The JitoSOL equation says "Median close · **2 pools**" while "Pools used" lists **3**, and the home row says
     "3 pools" (`asset/[symbol]/+page.svelte:85-101`, `m.median_close`). `live.pools` is the number of pools that
     cleared the volume floor *this hour*. The same happens on JupSOL ("1 pool" vs 2 listed). Screenshot:
     `review/jitosol-1440-light.png`.
  2. **Event duration.** The home "Last event" column shows the span, `(end − start)/3600` (`+page.svelte:154`), while every
     other place shows the qualifying hours: mSOL **3 h** vs 2 h, JupSOL **5 h** vs 4 h, USDe **7 h** vs 6 h, EURC **13 h** vs
     9 h (the event has `hours: 9`, `span_hours: 13`). Screenshot: `review/home-1440-light.png` (see also `REVIEW-numbers.md` P0-4).
  3. **Legend.** The gap chart legend shows "Event, by the rule" when the event is outside the visible window (EURC and
     USDe at 30 d; `GapChart.svelte` legend uses `events.length`, not the visible events). Screenshot: `review/eurc-1440-*.png`.
  4. **Event label.** The chart's event label "peak −0.44 %" sits above a line whose minimum is −0.47 % (same cause as F6).
- **Why it matters:** a judge who notices one mismatch stops trusting the others.
- **Fix:**
  1. "Median close of 2 of 3 pools this hour" (ES "mediana de 2 de 3 pools esta hora").
  2. Use `e.hours` everywhere and, where space allows, add the span: "9 h over 13 h".
  3. Build the legend from the events and misses in view.
  4. Label "0.44 % off normal".

#### F8 · P1 · `/embed` overflows to 1272 px on a phone, and the Copy buttons are off-screen
- **Where:** `/embed` at 390 (`src/routes/embed/+page.svelte:38-44,74-78`, `src/lib/ui/Seg.svelte`). Screenshot:
  `review/embed-390-light.png`.
- **What:** the document is 1272 px wide at a 390 px viewport, so the layout viewport grows and the panels run off the right
  edge. There are three causes: the asset picker `Seg` with 12 options is 704 px and can't wrap; the chart preview `<img>` is a
  fixed 560 px; and the `.codebox code` (`min-width:0` is set) sits in a panel whose own grid/flex track lacks `min-width:0`,
  so the 1086 px nowrap string sizes the panel.
- **Why it matters:** "copy a badge" is the last beat of the demo story, and on mobile you can't reach Copy.
- **Fix:** add `min-width:0` (or `minmax(0,1fr)`) on the panel's track. Make the asset picker scroll horizontally
  (`overflow-x:auto; scroll-snap-type:x`) or use a `<select>` under 760 px. Give the previews
  `img { max-width:100%; height:auto }`.

#### F9 · P1 · Under 760 px the topbar hides all navigation and the language switch
- **Where:** `src/app.css:216-220` (`.nav{display:none}`, `.tools .seg{display:none}`), `src/lib/ui/Topbar.svelte`.
  Screenshots: `review/home-390-light.png`, `review/jitosol-390-light.png`.
- **What:** on a phone, the topbar is logo, "Sample figures" and theme toggle only. Events, Embed and Method can be reached only
  through in-page links, and EN/ES can't be changed at all. The footer has no links.
- **Why it matters:** judges open demo links on phones, and the Spanish UI is a stated feature.
- **Fix:** keep the four nav items as a second row that scrolls horizontally (they fit at 390 at 14 px), or put them in a menu
  button. Move EN/ES into that row or the footer. Shrink "Sample figures" to an icon with `title` on mobile.

### P2

#### F10 · P2 · Capitalised reference labels inside sentences, plus mixed currency formats in ES (known issue 4)
- **Where:** `src/lib/view.js:41-49` `measuredAgainst()` returns the *table-cell* strings (`ref_fair_rate`
  "Fair value · {rate} SOL", `ref_euro_rate` "Euro · …", `ref_btc_price` "Bitcoin · ${usd}"), and
  `asset/[symbol]/+page.svelte:61` puts them inside `measured_against_sentence`. Screenshots: `review/jitosol-1440-light.png`
  ("measured against Fair value · 1.31481 SOL"), `review/jitosol-1440-light-es.png` ("medido contra Valor justo"),
  `review/eurc-1440-light.png` ("measured against Euro · 1.0815 USD").
- **Also:** in ES, `ref_btc_price` hard-codes `$` ("Bitcoin · $52.518"), and the same row's price reads "52.613 US$".
- **Fix:** split `measuredAgainst` into `refCell()` (capitalised, table) and `refSentence()` (lower-case, with an article):
  "measured against its fair value, 1.31481 SOL", "against the euro (1.0815 USD)", "against bitcoin ($52,518)". Format the
  BTC and EUR amounts with the locale formatter (`dollars()`), not a literal `$`.

#### F11 · P2 · Chart and ruler tick labels ignore the locale
- **Where:** `GapChart.svelte:41` (`label()` uses `toFixed` and a literal `%`), `Ruler.svelte:80` (`fmtEdge`), the badge
  and chart SVGs. Screenshots: `review/jitosol-1440-light-es.png` (axis "+2.00%", "−0.10%" beside body text "0,15 %"),
  `review/home-1440-light-es.png` (ruler "−0.10%").
- **Fix:** route every tick through `format.js`'s `gap()`/`absPct()`, which already produce "−0,10 %".

#### F12 · P2 · Label collisions in the charts and the ruler
- **Where and what:**
  1. EURC gap chart: two near-miss labels overprint ("3 h past its normal; neec3 h past…").
  2. "Par"/"Paridad" zone label collides with the near-miss label or the line at the right edge (JitoSOL ES, EURC).
  3. Ruler at 1440: "mSOL −0.11 %cbBTC −0.06 %" touch, and the "Par" label is struck through by the 0 line.
  4. Vertical ruler at 390: the stacked labels for JitoSOL and USDT are pushed down into the **Strain** band, so they read as
     strain.
  - Screenshots: `review/eurc-1440-dark.png`, `review/jitosol-1440-light-es.png`, `review/homefold-1440-dark.png`,
    `review/home-390-light.png`.
- **Why it matters (dataviz):** a label placed in a zone reads as a member of that zone, and overprinted labels are the
  first thing a design judge notices.
- **Fix:**
  1. Run the near-miss labels through the same greedy collision pass the ruler uses. Cap them at 2 and drop the second if
     their boxes intersect.
  2. Place the zone names at the left of the plot (the line is least likely there at the end of the series), or in the axis
     gutter.
  3. In the ruler, add 8 px of horizontal padding to each label box when packing, and offset "Par" from the 0 line.
  4. In the vertical ruler, clamp each label to stay within ±1 zone of its dot, and fan out sideways (two columns) before
     pushing vertically.

#### F13 · P2 · "−0.10 % · Par" next to "−0.11 % · Drift": the boundary is decided on unrounded values
- **Where:** home table and ruler, badges (`bSOL` −9.9 bp displays as "−0.10 %" with a Par chip). Screenshots:
  `review/home-1440-light.png`, `badges-on-white.png`.
- **Fix:** when |gap| rounds to the edge value, show the bp ("−9.9 bp") or a third decimal ("−0.099 %"), or decide the
  zone on the displayed value. The Method's "under 0.10 %" then stays literally true on screen.

#### F14 · P2 · The embedded chart SVG has no zone names, no normal band and no legend
- **Where:** `/chart/<sym>.svg` (`src/lib/badge.js` `kind === 'chart'`). Screenshot: `badges-on-white.png`.
- **What:** coloured bands with ticks ±0.10 / ±0.50 only. Strain and Break appear as unlabelled thin strips, and the ±2 %
  tick is missing. EURC's embed shows a line that spends many hours in the yellow band under a "Par" chip, because the
  ±0.40 % normal (reference noise) that explains it isn't drawn.
- **Fix:** add the right-edge zone names (as in the app), the pencil normal band, and a one-line footer:
  "Bands: Par < 0.10 % · Drift < 0.50 % · Strain < 2 % · pencil = its normal". Ship `theme=dark` in the snippet when the
  page is dark.

#### F15 · P2 · The chart placeholder heights don't match the rendered charts (CLS)
- **Where:** `GapChart.svelte:253` placeholder computed with `narrow=true` (w=0): 378 px vs 428 px rendered at desktop;
  `FairChart.svelte:79`: 240 px vs 260 px.
- **Fix:** with F2's nominal width, compute the placeholder from the same `narrow` the CSS breakpoint will produce, or
  reserve the height with CSS (`aspect-ratio` / `min-height` per breakpoint).

#### F16 · P2 · The home "Last event" spotlights a low-confidence single-pool event
- **Where:** `/` Steadiest footer ("Last event 33 days ago: EURC, 31 Oct"), `+page.svelte:101-102`.
- **What:** the EURC event is the one the rule marks "single pool, shown greyed". The headline line treats it the same as
  multi-pool events.
- **Fix:** "Last event 33 days ago: EURC, 31 Oct (single pool, low confidence). Last multi-pool event: USDe, 30 Oct."

#### F17 · P2 · Sparklines repeat three pastel bands on all 12 rows
- **Where:** `src/lib/charts/Mini.svelte`, home table. Screenshot: `review/home-1440-light.png`.
- **What:** at 36 px, the Par region is about 12 px and the Drift band sits directly against it, so every row looks
  "yellow-ish". Most rows are at par. The fixed shared scale is right (dataviz: no per-row autoscale); the decoration is too
  loud for 12 small multiples.
- **Fix:** in sparklines, draw only the two ±0.10 % edge hairlines and tint the Drift band at 40 % of its chart opacity.
  Keep full bands on the gap chart.

### P3

#### F18 · P3 · Badge snippets lack size attributes and baseline alignment
- **Where:** `/embed` snippets (`embed/+page.svelte:14-44`).
- **What:** `<img src=… alt=…>` without `width`/`height`, so host pages shift. Inline badges sit 3–4 px above the text
  baseline in a sentence (`badges-on-white.png`, first line).
- **Fix:** emit `width="178" height="20"` (known per asset) and `style="vertical-align:middle"` for the inline size.

#### F19 · P3 · Feed links don't point at the event
- **Where:** `feed.js` `url: /asset/EURC`.
- **Fix:** `/asset/eurc#EURC-1793415600`, which matches the in-page anchors the home page already links to.

#### F20 · P3 · Hero figure uses tabular figures
- **Where:** `.statement .big.gap` (`app.css:169` `.gap{font-variant-numeric:tabular-nums}`).
- **What:** "−0.13 %" at 56 px is set with tabular, slashed-zero figures that look loose. The dataviz rule is
  proportional figures on hero numbers and tabular figures only in columns.
- **Fix:** `.big { font-variant-numeric: proportional-nums; }`.

#### F21 · P3 · Small hit targets and 11 px helper text
- **Where:** ruler labels (16–17 px tall links, 12 per screen), "Table view" (55×18), the "All 12" crumb (31×20), the `.cov` text at
  11 px (`+page.svelte:252`). Detector: `tiny-text`.
- **Fix:** pad the ruler label links to 24 px tall (invisible padding), give `.linkbtn` `padding-block:4px`, and set `.cov` to
  0.75rem.

#### F22 · P3 · Tooling: `npm run check` breaks the running dev server, and `look.mjs` produces misleading light shots
- **Where:** `package.json` `check` (compiles Paraglide into the same `src/lib/paraglide` that the Vite plugin owns);
  `tests/look.mjs` (toggles `.dark` on `<html>` without updating `theme.dark`).
- **What:**
  1. After `npm run check`, every route returns 500 until the dev server restarts (seen twice during this review).
  2. With the OS in dark mode, `look.mjs`'s "light" shots keep the dark embed preview and the sun icon, because the Svelte
     theme state is still dark (`review/jitosol-1440-light.png`, Embed panel). Together with F2's fixed 3.5 s wait,
     the screenshot set can't be trusted as evidence.
- **Fix:**
  1. Point `check`'s Paraglide compile at a temp outdir, or drop it and let `svelte-check` run after `vite build`.
  2. In `look.mjs`, set `localStorage['parity-theme']` and reload (or call the toggle button), and emulate
     `prefers-color-scheme` through CDP.
  3. Also add `<meta name="color-scheme" content="light dark">` and a `theme-color` per theme.

---

## Charts (dataviz pass)

| Chart | Form | Verdict | Findings |
|---|---|---|---|
| Ruler (home, all 12 on one scale) | dot strip on a fixed zoned axis | Right form; "one scale for all" is the best idea on the page | F3 (pair as 2 dots), F12 (collisions, vertical labels in the wrong zone), F13 |
| Gap chart (asset) | line on a fixed zoned axis, pencil normal band, event washes, miss rings, volume strip, crosshair tooltip, keyboard, table twin | Strong. Zoned + Linear toggle answers the broken-axis objection; normal band makes "drama is earned" visible | F2 (SSR), F7.3/7.4 (legend, peak label), F11, F12, F15 |
| Market vs fair (LSTs) | two lines, one axis (SOL), direct end labels | Correct: one unit, no dual axis, estimated fair value in pencil dashes with `est.` | `est.` line at 45 % opacity is right; the y range is auto-scaled, which is right for a level chart, but say "axis not at zero" in the subtitle |
| Sparklines (home) | small multiples, shared fixed scale | Right method, too much band ink | F17 |
| Badges (inline, card) | stat badge + sparkline | Card is good on white and black at native 300×84; inline is legible at 20 px | F5 (reference, est.), F13, F18 |
| Chart SVG (560×220) | static line on zones | Needs its own legend; it leaves the app's context | F14 |

Colour: no green/red; the measured line is indigo and the reference is pencil; zones are background-only. Inks on zones pass AA
(drift 6.7:1, strain 6.1:1, break 6.8:1 light; ≥ 6.7:1 dark). Zone fills are deliberately near-surface (1.1 to 1.2:1),
which is acceptable because every band is labelled, except in sparklines and the chart SVG (F14, F17).

---

## What's working (keep)

- The **equation strip** on the LST pages: "$90.12 vs $90.24 = 1.31481 SOL × $68.63". It is a one-glance proof that the
  reference is read on-chain, which is the Solana-integration story in one line.
- **Near misses with reasons** ("1 h past its normal; needs 2") and "Didn't count" on home and events. This is the
  original insight: it shows the rule working, not just firing.
- **`/method`**: the rule, calibration windows, back-projection error table, known misses and what the data can't claim.
  Few hackathon entries publish their own failure cases.

---

## Screenshots (`tests/screenshots/review/`)

`home-1440-{light,dark}.png`, `homefold-1440-{light,dark}.png`, `home-390-{light,dark}.png`, `home-1440-light-es.png`,
`home-390-light-es.png`, `jitosol-1440-{light,dark}.png`, `jitosol-1440-light-es.png`, `jitosol-390-{light,dark}.png`,
`usdc-1440-{light,dark}.png`, `usdc-390-light.png`, `usdt-1440-{light,dark}.png`, `eurc-1440-{light,dark}.png`,
`inf-1440-{light,dark}.png`, `embed-1440-{light,dark}.png`, `embed-390-light.png`, `events-1440-light.png`,
`method-1440-light.png`, `badges-on-white.png`, `badges-on-black.png` (inline light/dark/default × 8 assets, cards
light/dark × 4, chart SVG × 2, at native size, 2× DPR).

Note: the "light" shots were taken like `look.mjs` (class toggle), so the embed preview inside them is the dark variant
(F22). The page colours themselves are correct.

---

## Resolution

Every finding, as **fixed**, **changed** (fixed differently from the suggestion) or **left** (on purpose), with the reason.

| # | Status | What was done |
|---|---|---|
| F1 | changed | The score is now **hours at par**: the share of measured hours, over 30 and 90 days, with the gap shown under 0.10 %, with one decimal and rounded down. p95 \|gap\| sits beside it and breaks ties. USDC/USDT are not ranked, and bSOL, JupSOL and INF carry `est.`. The copy changed on the home panel ("Most often at par, last 30 days"), the "At par" column, the asset page, `/method`, the API docs and ES. The values are 1–12 points below this review's table. The edge is the value as displayed, so 9.5 to 9.9 bp ("0.10 %") counts as Drift, consistent with F13. `tests/data.test.js` checks the review's method against the review's numbers (within 0.05), checks the engine values, and checks that the difference is exactly those edge hours. |
| F2 | fixed | GapChart, FairChart and the Ruler render real SVG on the server at a nominal width (806 px, 1200 px for the ruler), with a viewBox that scales. Each box has a fixed height per container width, so there is no empty box and no jump. `look.mjs` waits for hydration and for an `svg` in every chart container. |
| F3 | fixed | USDC/USDT is one "USDC ↔ USDT, pair" row with a "usual" note and a muted off-chain "sanity check" line. The ruler shows one paired marker (hollow dots at ±gap, one label), and the hero counts the pair once. PYUSD and USDe say "moves if USDC moves". |
| F4 | fixed | The hero splits the off-par assets: "at their usual basis" (within T of their normal) or "drifting" (real movement). The pair has its own "usual basis" chip. |
| F5 | fixed | The badges name their reference ("vs USDT, pair", "vs fair value", "vs BTC"). `est.` is shown on the inline badge, the card ("history est.") and the chart, and is tested at every size. |
| F6 | fixed | Every headline gives the gap to the reference at the peak hour and, separately, "N % below/above its 7-day normal". The 4 known titles are fixed and tested. The word is "Minor event", not "wobble". |
| F7 | fixed | The equation says "2 of 3 pools traded $250+ this hour", and "Last event" shows the counted hours. The legend shows Event and Didn't count only when they are in view. The chart label is "gap at peak · off normal", with a dot on the plotted peak hour. "N pools agree" counts agreeing pools ("up to N … in an hour"). |
| F8 | fixed | On `/embed` the picker wraps and the grid tracks have `minmax(0, 1fr)` / `min-width: 0`. Previews scale, and the page fits 390 px (detector: no sideways scroll). |
| F9 | fixed | Under 760 px the topbar has two rows: brand and tools (EN/ES kept), then the four nav items. |
| F10 | fixed | `refCell()` (capitalised, for cells) and `refSentence()` (lower case with an article, for sentences) exist in en and es. ES numbers come from Intl ("52.518 US$"), and the ES copy uses "US$". |
| F11 | fixed | Chart and ruler ticks use `format.js` (`gap()`), so ES shows "−0,10 %". |
| F12 | fixed | Near-miss labels go through a collision pass: four candidate spots, never across the par line or an event label. Zone names sit in the right gutter. The ruler pads labels, offsets "Par", draws leader lines under the labels, and keeps vertical labels near their dots (two columns, zone names at the band edges). |
| F13 | changed | The zone is decided on the displayed value: −9.9 bp shows "−0.10 %" and is Drift. The same rule applies to chips, ruler, badges and the score. |
| F14 | fixed | The chart SVG is 560 × 244, with ±0.10/0.50/2.00 ticks, zone names, the pencil normal band and a legend line. The snippet's `theme=dark` was left out: the host page's theme isn't known, and the preview follows the site theme. |
| F15 | fixed | Each box is fixed per breakpoint (428/378 and 260/240 px), the same as the rendered chart. |
| F16 | fixed | "Last event … (single pool, low confidence). Last multi-pool event: USDe, 30 Oct." |
| F17 | fixed | Sparklines: the zone tints are at 40 %, with surface Par and hairlines at ±0.10 %. |
| F18 | fixed | Snippets carry `width`/`height` (the real inline width per asset) and `vertical-align: middle` for the inline size. |
| F19 | fixed | Feed links go to `/asset/eurc#EURC-1793415600`. |
| F20 | fixed | `.statement .big` uses proportional figures. |
| F21 | fixed | Ruler links have 24 px targets, `.linkbtn` and the crumbs have `padding-block: 4px`, and there is no text under 12 px (chart text 12 px, `.est` and `.cov` 0.75 rem). |
| F22 | fixed | `npm run check` compiles the messages into a temp dir and copies only the changed files (`tools/paraglide-sync.mjs`), so the dev server keeps working. `look.mjs` sets the theme through localStorage, `prefers-color-scheme` and a reload. The pages have a `color-scheme` meta and a theme-color per scheme. Still open: `npm run build` rewrites `src/lib/paraglide` for production, so restart the dev server after a build. |

Detector after the fixes:
- **Sources:** 19 advisories (token drift; was 22).
- **URL scans:** nothing at 1440 or 390 except two known false positives, `nested-cards` (embed preview stages, rule-sheet table), plus copy stragglers.
- **Fixed in this pass:** the `side-tab` notes and two 390 px overflows.
