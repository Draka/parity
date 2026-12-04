---
name: Parity
description: "Is it worth what it says?" A peg monitor for 12 Solana assets, drawn like an observation chart: every gap is a reading on a zoned scale around par, and a published rule, not one reading, raises an event.
colors:
  chart-stock: "#eef1f6"
  sheet: "#ffffff"
  well: "#e6eaf1"
  hairline: "#d9dfe8"
  ink: "#141a33"
  ink-muted: "#545c78"
  pen: "#2c3ca6"
  on-pen: "#ffffff"
  pen-series: "#3a4cc4"
  pencil: "#857a62"
  pencil-ink: "#6b6150"
  grid: "#e8ecf2"
  axis: "#c3cad6"
  zone-drift: "#faf1c8"
  zone-strain: "#fbe0cc"
  zone-break: "#f7d5e3"
  drift: "#c8ad3f"
  strain: "#c65d26"
  break: "#991451"
  drift-ink: "#6b4f00"
  strain-ink: "#8a3d00"
  break-ink: "#8c1046"
  event: "#991451"
  on-event: "#ffffff"
  stale: "#6b7186"
typography:
  display:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 780
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  figure:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.25rem"
    fontWeight: 780
    lineHeight: 1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 780
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  section:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  panel:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 750
    lineHeight: 1.3
    letterSpacing: "0em"
  lede:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  body:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  table:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
  meta:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  small:
    fontFamily: "'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "0em"
  mono:
    fontFamily: "'Atkinson Hyperlegible Mono', ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.01em"
rounded:
  xs: "3px"
  sm: "4px"
  md: "7px"
  lg: "8px"
  sheet: "12px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "11": "44px"
  "14": "56px"
  "16": "64px"
components:
  button-primary:
    backgroundColor: "{colors.pen}"
    textColor: "{colors.on-pen}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "40px"
  button-quiet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "40px"
  chip-par:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.sm}"
    padding: "0 8px 0 6px"
    height: "22px"
  chip-drift:
    backgroundColor: "{colors.zone-drift}"
    textColor: "{colors.drift-ink}"
    rounded: "{rounded.sm}"
    padding: "0 8px 0 6px"
    height: "22px"
  chip-strain:
    backgroundColor: "{colors.zone-strain}"
    textColor: "{colors.strain-ink}"
    rounded: "{rounded.sm}"
    padding: "0 8px 0 6px"
    height: "22px"
  chip-event:
    backgroundColor: "{colors.event}"
    textColor: "{colors.on-event}"
    rounded: "{rounded.sm}"
    padding: "0 8px 0 6px"
    height: "22px"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
  sample-stamp:
    backgroundColor: "{colors.zone-drift}"
    textColor: "{colors.drift-ink}"
    rounded: "{rounded.sm}"
    padding: "3px 8px"
---

# Design System: Parity

Comps that show every rule below in use: `design/comps/` (open the HTML files straight from disk; add `?dark` to the
URL for the dark theme). Shots: `design/shots/`. Product truth: `PRODUCT.md`. Data truth: `docs/DATA.md` (owned by
the data work; this file follows it). Direction contract: `.impeccable/surfaces/design-comps-home-html.md`. Siblings
(shared stack, **not** shared look): `../hindsight/`, `../real-value/`.

## Overview

**North star: the observation chart.** On a hospital ward, every reading goes on a chart whose rows are shaded by
how far from normal they are, and a published track-and-trigger rule, not a single high reading, decides when to
call someone. Parity does that for pegs. Every gap is a reading plotted on a **zoned scale** around par; the zones
say how far is normal; a **rule** that needs hours, agreeing pools and real volume decides what is an event. Small
gaps are legible because the zone near par is drawn wide; real events are unmistakable because only the rule paints
the event colour.

It is not a costume: no paper texture, no clipboard, no medical red cross. The world lends four things only:

1. **Palette**: cool chart-stock ground, white sheets, indigo **pen** for what was measured, warm **pencil** for
   references and estimates, and the zone tints (butter, apricot, rose).
2. **Type**: Atkinson Hyperlegible, a face made for reading under poor conditions, with unambiguous figures
   (slashed zero, open 1/l/I). Tiny numbers are the product; this face makes them hard to misread.
3. **Density**: tables, hairlines and tabular figures; dense but calm.
4. **One signature move**: the **zoned scale** with symmetric bands around par, used by every chart, the ruler,
   every mini chart and every badge, never auto-fitted per asset.

What makes it ours and not the siblings': Hindsight is white paper with a plum band, Archivo, blue/vermilion and
numbered exhibits. Real Value is warm off-white, Hanken Grotesk and green. Parity has **no colour band at all**:
its colour lives in the zones of its charts. Indigo pen and pencil instead of gain/loss colours; Atkinson instead of
a grotesque. What it refuses: the dark price dashboard (green/red tickers, neon, auto-scaled sparklines that turn
noise into drama), hero-metric tiles, and alarm styling for gaps that are normal.

Modes per surface:

| Surface | Route (suggested) | Mode | What success looks like |
|---|---|---|---|
| Home | `/` | Persuade hero, then Operate | Knows in one glance whether anything is wrong; scans the ranking; opens an asset |
| Asset | `/asset/[slug]` | Operate / Read | Sees the gap, what it is measured against, how it is computed, its normal range, events and near misses |
| Events | `/events`, `/events/[id]` | Read | Reads what happened, when, for how long, how many pools agreed, and why near misses didn't count |
| Embed | `/embed`, `/badge/[slug].svg`, `/chart/[slug].svg` | Operate | Copies a badge that stays honest inside someone else's page |
| Feeds | `/events.json`, `/events.rss` | n/a | Same words as the site |

The market is quiet (11 events in 185 days across 12 assets, `docs/DATA.md` §0). **The home page leads with the
live gap table and the stability ranking, never with events.** Events sit below the table, with near misses beside
them, so a quiet week still reads as information ("Most hours, nothing happens").

### Voice

Plain, exact, calm. A public bulletin, not a trading desk. Say what was measured, against what, and when.

- Always name the reference: "0.14% below its on-chain fair value", "0.05% below USDC", never just "−0.14%" in a
  sentence.
- State durations and counts exactly: "3 h", "3 of 3 pools", "11 events in 185 days". Never "a few hours",
  "several pools", "often".
- Say why something didn't count: "one trade at −1.10% inside the hour; the hour closed at −0.04%".
- Words we use: gap, par, reference, fair value, normal (the 7-day median), threshold, event, near miss, pool,
  hourly close, measured, estimated, stale. State names: **Par, Drift, Strain, Break, Event, Stale**, one word each,
  identical in UI, badges and feeds.
- Words we avoid: depeg alert, crash, danger, panic, safe, guaranteed, AI, alpha, emojis, exclamation marks.
  "Depeg" appears only as the name of an event severity, never as a headline adjective.
- Buttons name the action: "See all 12", "Event feed", "Copy link", "Copy", "Table view".
- Errors and gaps in data name the cause: "No new close for 3 h 12 m. The last value is shown in grey."
- **Spanish** is a full translation in the same register (tú when addressing): "¿Vale lo que dice?",
  "0,14 % por debajo de su valor justo", "Normal: mediana de 7 días ± 0,15 %", "No contó: le faltan 2 horas
  seguidas". State names: Paridad, Deriva, Tensión, Ruptura, Evento, Sin datos. Basis points are "pb".
- Every comp, demo and screenshot carries the **Sample figures** stamp. Real data never does.

## Colors

Strategy: **full palette with named roles, on a restrained ground.** Neutrals are cool and tinted toward the indigo;
the colour that gives the product its identity is the zone ramp, which appears in every chart. Pen indigo is spent
on what was measured and on what you can press; pencil is spent on references and estimates; event magenta only
where the rule fired.

Physical scene: a holder checking a rumour on the phone at night, a writer at a desk in daylight, and a badge sitting
inside a light newsletter. Light is canonical (badges default to it), dark is first-class; each value below was
chosen and checked, not flipped.

### Tokens, light and dark

| Token (`--color-*`) | Role | Light | Dark |
|---|---|---|---|
| `background` | Chart stock: the page ground | `#eef1f6` | `#0d1020` |
| `surface` | Sheets: tables, charts, panels; the Par band | `#ffffff` | `#151a2e` |
| `sunken` | Wells: segmented tracks, code, Par chip, reference terms | `#e6eaf1` | `#0a0d19` |
| `border` | Hairlines and sheet borders | `#d9dfe8` | `#262c44` |
| `text` | Ink | `#141a33` | `#e7eaf6` |
| `muted` | Secondary text, axis ticks, captions | `#545c78` | `#9aa1bd` |
| `accent` | Pen: links, primary button, focus, selection | `#2c3ca6` | `#9aa6ff` |
| `on-accent` | Text on pen | `#ffffff` | `#10163a` |
| `measured` | Pen as data: the measured series, its dots | `#3a4cc4` | `#7b8af0` |
| `reference` | Pencil as marks: fair value, baseline, normal band, estimates | `#857a62` | `#a89c80` |
| `reference-ink` | Pencil as text ("est.", estimate labels) | `#6b6150` | `#b8ad92` |
| `grid` | Zone edges and gridlines (solid hairline) | `#e8ecf2` | `#1e2339` |
| `axis` | Axes other than par | `#c3cad6` | `#39405c` |
| `par-line` | The zero line (at 55 % opacity) | `#141a33` | `#e7eaf6` |
| `zone-drift` / `zone-strain` / `zone-break` | Band tints and chip fills | `#faf1c8` / `#fbe0cc` / `#f7d5e3` | `#2e2a14` / `#36231a` / `#3d1a30` |
| `drift` / `strain` / `break` | Severity marks (glyphs, near-miss rings) | `#c8ad3f` / `#c65d26` / `#991451` | `#c8942d` / `#b24b0a` / `#dd5f9d` |
| `drift-ink` / `strain-ink` / `break-ink` | Severity text (zone labels, chip text) | `#6b4f00` / `#8a3d00` / `#8c1046` | `#e3c063` / `#f0a070` / `#f28dbd` |
| `event` / `on-event` | The rule fired: event brackets, event chips | `#991451` / `#ffffff` | `#dd5f9d` / `#20081a` |
| `stale` | Stale data | `#6b7186` | `#8a91aa` |

### Contrast (WCAG 2 ratio, computed with the dataviz skill's `contrast()`)

| Pair | Light | Dark |
|---|---|---|
| text on surface / background | 17.1 / 15.1 | 14.4 / 15.7 |
| muted on surface / background / sunken | 6.6 / 5.8 / 5.5 | 6.7 / 7.4 / 7.6 |
| accent on surface (links) · on-accent on accent | 9.1 · 9.1 | 7.6 · 7.7 |
| reference-ink on surface / background | 6.1 / 5.4 | 7.7 / 8.5 |
| drift-ink / strain-ink / break-ink on their zone | 6.7 / 6.1 / 6.8 | 8.2 / 7.1 / 6.7 |
| on-event on event | 8.2 | 5.6 |
| measured on the zone tints (drift / strain / break) | 6.1 / 5.5 / 5.2 | 4.6 / 4.8 / 4.9 |
| stale on surface | 4.9 | 5.5 |
| zone tints on surface | 1.1–1.4 (fills only, always labelled) | 1.1–1.2 |

### Chart colour validation (dataviz `validate_palette.js --pairs all`)

- Pen vs pencil (the two series on LST charts): light `#3a4cc4`/`#857a62` CVD ΔE 22.6, normal 24.8; dark
  `#7b8af0`/`#a89c80` CVD 19.0, normal 19.5. Pencil is deliberately below the chroma floor: it is a reference ink,
  not a categorical identity, and it is always labelled.
- Pen + the three severity marks: light `#3a4cc4, #c8ad3f, #c65d26, #991451` all-pairs CVD ΔE 14.9, normal 19.2,
  pass (drift is 2.2:1 on white: relief by label, it is never alone). Dark `#7b8af0, #c8942d, #b24b0a, #dd5f9d`
  CVD 13.1, normal 18.1, pass.
- Severity is a semantic heat ramp (butter → apricot → rose-magenta), not a categorical palette: it always ships with
  its glyph and its word, and in charts with its position. Break is pushed toward magenta so it never collapses into
  strain for protan/deutan readers.

### Named rules

- **The no-band rule.** Parity has no house-colour band. Colour belongs to the zones; the chrome stays ink on stock.
- **The pen/pencil rule.** Pen (indigo) = measured on chain or in pools. Pencil (warm graphite) = a reference, a
  derived normal, or an estimate. A reader can tell what was measured from what was computed without a legend.
- **The event-colour rule.** Magenta-rose fill appears only where the rule fired (event brackets, event chips, the
  event state of badges). A gap in the Break zone that is not an event shows the zone tint, not the event colour.
- **The no-green/red rule.** Direction (above/below) is never coloured. Sign and position carry it.
- **The one-scale rule.** Every chart of a gap uses the same zoned scale. Never auto-fit a gap chart to its data:
  auto-scaling is exactly how noise gets turned into drama.

## The gap: how it is written

- **Unit: percent, two decimals, always.** `−0.14%`, `+0.20%`, `0.00%`. Fixed precision so `0.05` is never
  rounded to `0.1` and columns align. Basis points are the precision unit, shown second where the reader studies
  one asset: the asset headline (`−14 bp`), tooltips, the JSON (`gap_bp`). Never mix units in one column.
- **Sign always**, true minus **U+2212** (`−`), never a hyphen; `+` for premiums. Exactly zero (|gap| < 0.005 %) is
  `0.00%` with no sign.
- **Definition, printed on the page:** gap = market price ÷ what it is worth − 1, from the median hourly close of
  the listed pools. Negative = trades below (discount), positive = above (premium).
- **Locale:** `en` "−0.14%" (no space). `es` "−0,14 %" (comma decimal, non-breaking thin space before %, U+2212
  kept: Intl gives a hyphen-minus, replace it). Implement with `Intl.NumberFormat(locale, { style: 'percent',
  minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })` then swap `-` for `−`.
- **In a sentence, always with its reference:** "0.14% below its on-chain fair value". Headline figures use
  proportional figures; tables and axes use `tabular-nums`.
- **Prices** keep the precision of their unit: stables 4 decimals (`0.9995 USDC`, `$1.0784`), BTC whole dollars
  (`$61,395`), LST price 2 decimals (`$90.15`), SOL ratios 5 decimals (`1.31481 SOL`).
- **Times are UTC**, always labelled: "14 Nov, 06:00 UTC". Durations exact: `3 h`, `3 h 12 m` (`es`: `3 h 12 min`).

## The severity scale (zones)

Zones answer "how far is the price from what it is worth?", in absolute terms, the same for every asset:

| Zone | |gap| | Glyph | Chip | Meaning |
|---|---|---|---|---|
| **Par** | under 0.10% | `=` aligned bars | ink on well | Normal. Most assets most of the time |
| **Drift** | 0.10% to 0.50% | lower bar offset | drift-ink on butter | Measurably off. Includes permanent basis (INF trades ~0.22% under fair) |
| **Strain** | 0.50% to 2.00% | lower bar offset further | strain-ink on apricot | Large for a peg. Rare in calm markets |
| **Break** | 2.00% or more | `≠` struck bars | break-ink on rose | The peg is not holding |

The **zoned scale** draws each zone at a fixed share of the half-axis, linear inside a zone: Par 34 %, Drift 30 %,
Strain 22 %, Break 14 % (clamped at ±6 %, beyond which a value sits at the edge with its number). Bands are
symmetric: **below par is always left or down**, above is right or up. Zone edges are labelled on every axis
(`±0.10%`, `±0.50%`, `±2.00%`), the zone names sit inside the bands, and every chart offers **Linear** as an
alternative (segmented control, next to range).

### Events are a different question

Events answer "did the rule fire?" and follow `docs/DATA.md` §3.2 (rule v1), printed on the home page in words:

- An hour counts when the **median close** across the asset's pools is at least its **threshold** away from its
  **own normal** (the median of the previous 7 days) and **at least two pools agree** on the direction.
- An event is **2 or more such hours** (8 for EURC) on the same side, with gaps of at most 3 hours. Pool-hours with
  under $250 traded are ignored; prints more than 10 % away are dropped.
- Thresholds: US dollar stables and LSTs 0.15 %, INF 0.25 %, EURC 0.40 % (8 h), wrapped BTC 0.50 %.
- **Event severity** (peak distance past the threshold): **Minor** under 2×, **Depeg** 2× to 5×, **Major** beyond
  5× or 1.00 %. Chip: Minor = `≠` on rose tint with a hairline in event colour; Depeg and Major = solid event fill.
- Single-pool events (`confidence: single_pool`) are listed greyed with "1 pool, low confidence" and don't count
  toward the stability penalty.
- "Calibrated on 185 days of data", never "validated".

So a −0.33 % hour can sit in the Drift zone and still not be an event (one hour), and a 0.25 % event can sit in the
Drift zone and be one. Zones never trigger anything; the bracket shows the rule.

In gap charts the rule is drawn: the **normal range** (7-day median ± threshold) is a pencil ribbon (pencil at 10 %
fill, 1 px pencil edges, 1.5 px pencil median line). An event is a vertical event-colour wash over the plot with a
4 px bar on top and its label above the plot (`E-0014 3 h · peak −0.62%`), minimum 8 px wide. A **near miss** is a
hollow ring in the strain colour with a leader and "Didn't count / 1 hour past its normal; needs 2". A **wick** (an
intra-hour low or high that never became a close) is a hollow pencil diamond on a dotted pencil stem from the close.

## Measured vs estimated

| What | Measured | Estimated |
|---|---|---|
| Reference line (fair value, baseline) | solid pencil 2 px; filled pencil dots at each on-chain read | dashed pencil 2 px (5/4); hollow pencil dots |
| A gap computed on an estimated reference | pen line, full opacity | the same pen line at 45 % opacity, with a dashed pencil rule along the top of the plot over the estimated span and the label "Fair value estimated" |
| Mini charts | — | line at 45 % opacity, dashed pencil rule along the top edge |
| Numbers | plain | the `est.` tag: 11 px, pencil-ink, 1 px dashed border, after the value or the reference name |
| Current value | live read: always measured | — |

Where it applies (from `docs/DATA.md` §4): JitoSOL and mSOL fair-value history is exact (Jito stake pool API, Marinade
API); bSOL, JupSOL and INF history is back-projected from yield and must carry `est.` everywhere it appears,
including their stability numbers. Within an epoch, the stake pool only updates at the boundary, so the accrual since
the last read is drawn as a short dashed pencil segment ending in a hollow dot labelled "est.". **Coverage** is
shown where it is low: "40% of hours measured" under the stability score for bSOL, JupSOL and USDe; assets under 30 %
coverage are not ranked.

**Stale data** (no new hourly close for more than 2 hours): the value turns `stale` grey, the glyph becomes dashed
bars, the state reads "Stale" with the exact age ("3 h 12 m"), and mini chart lines turn dashed grey with a hollow
end dot. Stale beats every other state.

**USDC/USDT.** On chain they are only measurable against each other (`docs/DATA.md` §1.4). USDT and the other USD
stables are "measured against USDC, at par"; USDC's row reads "USDT, as a pair", and USDC's own off-chain USD price
(CoinGecko) is shown beside it, labelled off-chain. Off-chain prices never create or end an event.

## Typography

Fonts (self-hosted, OFL): **Atkinson Hyperlegible Next** (variable, wght 200–800, has `tnum`, `pnum`, U+2212) for
everything; **Atkinson Hyperlegible Mono** only for addresses, pool IDs, code and the embed snippets. Packages:
`@fontsource-variable/atkinson-hyperlegible-next` and `@fontsource-variable/atkinson-hyperlegible-mono` (if not
available, self-host the WOFF2 files in `design/comps/fonts/`). Neither face has `≈`: write "est.", never `≈`.

Why Atkinson: designed by the Braille Institute so characters can't be confused (0/O, 1/l/I, the slashed zero).
On a product whose whole content is "−0.05% vs −0.08%", that is the point. It is far from the siblings' Archivo and
Hanken Grotesk and from the overused list.

| Role | Size / line | Weight | Use |
|---|---|---|---|
| display | 56px / 1.02, −0.03em | 780 | Home question only (38px under 760px) |
| figure | 52px / 1, −0.025em | 780 | The gap on an asset page (42px mobile), proportional figures |
| title | 32px / 1.1, −0.02em | 780 | Asset name (26px mobile) |
| section | 22px / 1.2, −0.015em | 750 | Section headings (20px mobile) |
| statement | 22px | 650 | "below its on-chain fair value" next to the figure (18px mobile) |
| panel | 15–17px / 1.3 | 750 | Sheet and chart titles |
| lede | 18px / 1.5 | 400 | Home lede (16px mobile), max 58ch |
| body | 15px / 1.5 | 400 | UI text |
| table | 14px / 1.4 | 400–750 | Table cells, `tabular-nums` |
| meta | 13px / 1.45 | 400–650 | Captions, definition lists, notes |
| small | 12px / 1.3 | 650 | Table heads (sentence case, muted), chips |
| axis | 11.5px | 400 | Chart ticks; zone names 11px 700 in their ink |
| mono | 13px (11.5px in pool rows) | 400 | Addresses (`Hp53…QKp`), code |

Rules: no eyebrow/kicker labels, no uppercase tracking; headings are sentence case. Never below 11px for anything
readable. Chart labels that cross marks get a 4px `surface` halo (`paint-order: stroke`).

## Layout

House frame (`svelte.md`): `grid h-dvh`, inner panels scroll. The comps scroll the document with a sticky top bar for
screenshot convenience.

- **Top bar** 60px (54 mobile), translucent stock with blur, hairline below: logo + wordmark, nav (Assets, Events,
  Embed, Method; hidden under 760px), Sample stamp (demo only), EN/ES segmented, theme button.
- **Content** max 1312px, 32px sides (16 mobile).
- **Home**: hero grid `minmax(0,1fr) 380px` (question, lede, live status line with Par/Drift counts and "No event
  open", actions; right: **Steadiest, last 30 days** ranking with meters and the "last event N days ago" line),
  then the **Parity ruler** sheet, then **All 12** table, then Events + near misses (left) and The rule (right,
  420px). Under 1000px everything is one column; under 760px the ruler turns vertical (above par up) and the table
  becomes a list (asset + gap + chip, a full-width mini chart, then price · liquidity · stability · last event).
- **Asset**: `minmax(0,1fr) 368px` (main | side). Main: breadcrumb, head (mark, name + state chip, subtitle naming the
  reference), the statement (figure + words + bp), as-of line, **the equation**, gap chart, the second chart (LST:
  market vs fair value; event assets: the event close-up), events and near misses table. Side (sticky): How it's
  measured, Pools used, Size and record, Embed this. Under 1080px the side follows the main column.
- Spacing scale 4/8/12/16/20/24/32/44/56/64. More space above a section heading (64px) than below (16px).
- URL owns state: `/asset/jitosol?range=30d&scale=zoned`, `/?show=sol&sort=gap`, `/events/E-0014`.

## Elevation & shapes

Flat. Sheets are white on stock with a 1px border and a 12px radius; no shadows except `shadow-pop` for tooltips and
popovers (`0 10px 28px -8px rgb(20 26 51 / .22), 0 2px 6px rgb(20 26 51 / .08)`; dark uses black at .6/.4).
Radii: 3px (`est.` tag), 4px (chips, badges' inline form), 7px (segmented, small buttons), 8px (buttons, badge
cards), 10–12px (chart badge, sheets). Token marks are 28px circles (44 on the asset head) holding the token image;
the comps use ink initials as a stand-in.

## Components

Generic UI in `src/lib/ui/`, charts in `src/lib/charts/` (plain Svelte + SVG, no chart library; every chart takes
data and the shared zoned-scale module `src/lib/charts/zones.js`, testable in node). The comps' `design/comps/parity.js`
is a working reference for each drawing function.

- **Logo / glyph** (`ui/Glyph.svelte`): the `=` mark. Logo = ink rounded square with two stock bars, the lower one
  offset 1.6px (a tiny drift). Severity glyph 14px: aligned (Par), offset 2.5px (Drift), offset 4.5px (Strain),
  struck `≠` (Break, Event), four dashes (Stale). Authored SVG, `currentColor`.
- **State chip** (`ui/StateChip.svelte`): glyph + one word. Precedence: Stale > Event (open) > zone.
- **Event chip** (`ui/EventChip.svelte`): `≠` + "Minor event" / "Depeg" / "Major depeg", or "Event E-0014 · depeg".
- **Gap** (`ui/Gap.svelte`): formats per the rules above; `bp` prop for the secondary unit; `est` prop adds the tag.
- **Parity ruler** (`charts/Ruler.svelte`): all assets on one horizontal zoned axis; labels (ticker + gap) placed
  greedily in up to 3 lanes above and below with leader lines; dots 12px pen with a 2.5px ring in their zone tint.
  Vertical under 760px: labels dodged in a column to the right with elbow leaders. Every label links to its asset.
- **Mini chart** (`charts/Mini.svelte`): 176×36 in the table, full width × 40 on mobile, 162×26 in card badges;
  same zones, par line, pen 1.5px, end dot; events as solid event-colour slivers (≥ 3px); estimated history as
  above.
- **Gap chart** (`charts/GapChart.svelte`): zoned y-axis with edge ticks and zone names; the normal-range ribbon;
  event brackets; near misses; wicks; end dot; optional hourly volume strip under it (bars muted at 55 %, event
  hours in event colour, max labelled); hover/focus crosshair with a tooltip (date-time, gap and price, normal and
  pools, volume); Range (7 d / 30 d / 90 d / 6 m) and Scale (Zoned / Linear) segmented controls; "Table view" link
  to the table twin.
- **Fair value chart** (`charts/FairChart.svelte`, LSTs): linear SOL axis; market pen line; fair value as pencil
  steps per epoch (solid + filled dots when read, dashed + hollow when estimated); the in-epoch accrual estimate;
  end labels with both values.
- **The equation** (`asset/Equation.svelte`): market term `vs` reference terms, each with value, label and source
  line; reference terms on a `sunken` field. LST: `$90.15 vs $90.27 = 1.31481 SOL × $68.66`. USD stables:
  `0.9995 USDC vs 1 USDC`, plus the off-chain USDC line. EURC: `$1.0784 vs €1 = $1.0810`. Stacks to rows on mobile.
- **Event facts** (`events/EventFacts.svelte`): Started, Peak (with distance past its normal), Ended, Lasted (with
  the rule's minimum), Pools (n of n agree, volume), Severity (× threshold); Copy link, JSON.
- **Near-miss list** ("Didn't count"): date, sentence, reason word (wick, 1 pool, 1 h).
- **Steadiest ranking** (`home/Steadiest.svelte`): top 5 by 30-day stability with 6px pen meters, a dashed rule, and
  the least steady; low-coverage assets carry their coverage.
- **Tables**: sortable heads (`aria-sort`), filters as a segmented control above (All 12 · US dollar · Euro ·
  Bitcoin · Staked SOL), group order fixed, columns fixed (filters change rows only). Stability column "30 d · 90 d"
  with coverage under it when below 80 %. **No pool age** anywhere (`docs/DATA.md` §7).
- **Buttons, inputs**: primary (pen, 40px, 8px radius, 700), quiet (sheet + hairline), small (32px). All
  interactive elements: hover, `:focus-visible` 2px pen ring with 2px offset, active, disabled (40 %), loading
  (label stays, spinner replaces the trailing icon).
- **Sample stamp**: "Sample figures" with an info icon, drift-ink on butter, in the top bar of every demo.
- **Attribution** (footer of every page and every chart badge): "Pools, prices and hourly candles: CoinGecko API
  (onchain). Fair value and supply: Solana RPC, with history from the Jito and Marinade APIs."

## Badges and embeds

Standalone SVG, literal colours (no CSS variables), light by default, `?theme=dark` available. Text is converted
to outlines at render time (Atkinson glyph paths), because an `<img>` can't load our fonts; `<title>` and
`aria-label` carry the full reading ("USDT is 0.05% below USDC: par"). Every badge names its reference and its
time, so a screenshot stays honest.

| Size | Box | Contents |
|---|---|---|
| Inline | 20px tall, width from text | ink head (`=` + ticker) · state segment (glyph, gap, state word) |
| Card | 300 × 84 | ticker + "vs reference", state chip, gap (24px), 30-day mini chart on the shared scale, time, "30 days · Parity" |
| Chart | 560 × 220 | ticker, gap, "vs reference, last 30 days", state chip, zoned chart with ±0.10/±0.50 ticks and events, note line, attribution |

| State | Inline segment | Card / chart |
|---|---|---|
| **On par** | well grey, ink-muted text, aligned `=` | Par chip |
| **Drifting** | butter, drift-ink, offset `=` (Strain: apricot) | Drift / Strain chip |
| **Event** | solid event fill, `≠`, "event" | Event chip, event sliver(s) on the chart, note "Event E-0016 open for 4 h" |
| **Stale** | sheet fill with a dashed border, grey dashed glyph, last value + exact age | Stale chip, grey gap, dashed grey line, note "No new close for 3 h 12 m" |

URLs: `/badge/[slug].svg?size=inline|card&theme=light|dark`, `/chart/[slug].svg?days=30&theme=…`. Cache for the
hour; `Cache-Control: max-age=300, stale-while-revalidate`. Feeds use the same words: RSS titles like "USDT: Depeg
event ended, 3 h, peak −0.62%", JSON with `gap_pct` and `gap_bp`.

## Motion

Operate surfaces: 150–220ms, `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, state only. Range/scale changes crossfade
the plot (150ms) and keep the axis; filters crossfade the table body; tooltips appear without delay and fade out in
100ms; refetch holds the previous render at 60 % opacity, never a skeleton flash.

**The one authored moment:** when a new hourly close lands, each dot on the Parity ruler glides from its old
position to its new one (600ms, ease-out) and the changed digits of the gap crossfade. If a state changes, the chip
swaps after the dot arrives. Nothing pulses, blinks or shakes, events included. `prefers-reduced-motion`: values
jump in place.

## States

- **Loading** (first visit, cache cold): top bar and table skeleton with real column heads and the 12 tickers
  already listed (they are static); ruler dots appear when the first live batch lands. Asset page: equation terms
  fill as their sources answer.
- **Quiet** (no events in range): "No events in the last 90 days." plus the near misses if any, plus the stability
  number. Never an empty illustration.
- **Low coverage**: "40% of hours measured" under stability; the chart leaves gaps where an hour is unknown (never
  carry a value forward, `docs/DATA.md` §2).
- **Low confidence** (single pool, INF): greyed event rows with "1 pool, low confidence".
- **Stale**: as above, per asset, with exact age. A global banner only if every asset is stale ("CoinGecko hasn't
  answered for 2 h 10 m. Showing the last data we have.").
- **Error**: rate-limited or failed source names the source and the retry ("Solana RPC didn't answer. Fair values
  are from 19:58 UTC.").

## Do's and Don'ts

### Do
- **Do** name the reference in every sentence and on every badge.
- **Do** draw every gap on the one zoned scale, with labelled zone edges and a Linear option.
- **Do** show the rule's normal range on asset charts, and list near misses with their reason.
- **Do** mark estimated data with pencil dashes, 45 % lines and the `est.` tag, everywhere it appears.
- **Do** sign every gap with U+2212 or `+`, two decimals, percent first, bp second.
- **Do** lead the home page with the table and the stability ranking; events come after.
- **Do** stamp every demo "Sample figures".

### Don't
- **Don't** use green/red, or colour direction at all.
- **Don't** use the event colour for anything the rule didn't fire on.
- **Don't** auto-scale a gap chart, or show candle wicks as if they were closes.
- **Don't** show pool age, or rank assets with under 30 % coverage.
- **Don't** let CoinGecko's off-chain prices create or end an event.
- **Don't** add a colour band, glow, gradient, kicker labels, or hero-metric tiles.
- **Don't** use `dark:` utilities; swap tokens under `.dark`.

## Implementation: the `@theme` block (paste into `src/app.css`)

```css
@import 'tailwindcss';
@import '@fontsource-variable/atkinson-hyperlegible-next';
@import '@fontsource-variable/atkinson-hyperlegible-mono';

@custom-variant dark (&:where(.dark, .dark *));

/* Named for their job; dark mode only swaps values. accent = pen (press + links) · measured = pen as data ·
   reference = pencil (references, normals, estimates) · zone-* = band tints · drift/strain/break = severity marks ·
   event = only where the rule fired */
@theme {
	--font-sans: 'Atkinson Hyperlegible Next Variable', 'Atkinson Hyperlegible Next', ui-sans-serif, system-ui, sans-serif;
	--font-mono: 'Atkinson Hyperlegible Mono Variable', 'Atkinson Hyperlegible Mono', ui-monospace, monospace;

	--color-background: #eef1f6;
	--color-surface: #ffffff;
	--color-sunken: #e6eaf1;
	--color-border: #d9dfe8;
	--color-text: #141a33;
	--color-muted: #545c78;
	--color-accent: #2c3ca6;
	--color-on-accent: #ffffff;
	--color-measured: #3a4cc4;
	--color-reference: #857a62;
	--color-reference-ink: #6b6150;
	--color-grid: #e8ecf2;
	--color-axis: #c3cad6;
	--color-par-line: #141a33;
	--color-zone-drift: #faf1c8;
	--color-zone-strain: #fbe0cc;
	--color-zone-break: #f7d5e3;
	--color-drift: #c8ad3f;
	--color-strain: #c65d26;
	--color-break: #991451;
	--color-drift-ink: #6b4f00;
	--color-strain-ink: #8a3d00;
	--color-break-ink: #8c1046;
	--color-event: #991451;
	--color-on-event: #ffffff;
	--color-stale: #6b7186;

	--text-display: 3.5rem;
	--text-display--line-height: 1.02;
	--text-display--letter-spacing: -0.03em;
	--text-figure: 3.25rem;
	--text-figure--line-height: 1;
	--text-title: 2rem;
	--text-title--line-height: 1.1;
	--text-section: 1.375rem;
	--text-section--line-height: 1.2;
	--text-statement: 1.375rem;
	--text-lede: 1.125rem;
	--text-lede--line-height: 1.5;
	--text-body: 0.9375rem;
	--text-body--line-height: 1.5;
	--text-table: 0.875rem;
	--text-meta: 0.8125rem;
	--text-small: 0.75rem;
	--text-axis: 0.71875rem;

	--radius-xs: 3px;
	--radius-sm: 4px;
	--radius-md: 7px;
	--radius-lg: 8px;
	--radius-sheet: 12px;

	--shadow-pop: 0 10px 28px -8px rgb(20 26 51 / 0.22), 0 2px 6px rgb(20 26 51 / 0.08);
	--ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}

@layer base {
	:root { color-scheme: light; accent-color: var(--color-accent); scrollbar-color: var(--color-axis) transparent; }
	.dark {
		color-scheme: dark;
		--color-background: #0d1020;
		--color-surface: #151a2e;
		--color-sunken: #0a0d19;
		--color-border: #262c44;
		--color-text: #e7eaf6;
		--color-muted: #9aa1bd;
		--color-accent: #9aa6ff;
		--color-on-accent: #10163a;
		--color-measured: #7b8af0;
		--color-reference: #a89c80;
		--color-reference-ink: #b8ad92;
		--color-grid: #1e2339;
		--color-axis: #39405c;
		--color-par-line: #e7eaf6;
		--color-zone-drift: #2e2a14;
		--color-zone-strain: #36231a;
		--color-zone-break: #3d1a30;
		--color-drift: #c8942d;
		--color-strain: #b24b0a;
		--color-break: #dd5f9d;
		--color-drift-ink: #e3c063;
		--color-strain-ink: #f0a070;
		--color-break-ink: #f28dbd;
		--color-event: #dd5f9d;
		--color-on-event: #20081a;
		--color-stale: #8a91aa;
		--shadow-pop: 0 12px 32px -6px rgb(0 0 0 / 0.6), 0 2px 6px rgb(0 0 0 / 0.4);
	}
	html, body { height: 100%; background: var(--color-background); color: var(--color-text); font-family: var(--font-sans); -webkit-font-smoothing: antialiased; }
	body { font-size: var(--text-body); line-height: 1.5; } /* never on html: 1rem stays 16px */
	::selection { background: color-mix(in oklab, var(--color-measured) 26%, transparent); }
	:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }
	h1, h2, h3 { text-wrap: balance; }
	p { text-wrap: pretty; }
	a { text-underline-offset: 0.2em; text-decoration-thickness: 1px; }
}

@layer utilities {
	.figures { font-variant-numeric: tabular-nums; } /* columns and axes only, never on the big gap figure */
	.halo { paint-order: stroke; stroke: var(--color-surface); stroke-width: 4px; stroke-linejoin: round; } /* SVG labels over marks */
}
```

The comps (`design/comps/parity.css`) use the same values as plain custom properties; when in doubt, the comp is the
reference for spacing and this file for tokens.
