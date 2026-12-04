# Parity design comps

Static HTML comps for phase 1. No build step: open any file in `comps/` straight from disk. Add `?dark` to the URL
for the dark theme. Every figure is a **sample figure** (the pages are stamped as such); real pools, supply and rule
parameters follow `docs/DATA.md`.

| Comp | What it shows |
|---|---|
| `comps/home.html` | Hero question and live status, steadiest ranking, all 12 on the zoned ruler, the ranked table, events with near misses, the published rule |
| `comps/asset-jitosol.html` | An LST: gap to on-chain fair value, the equation, normal-range band, a near miss, market vs fair value in SOL with estimated accrual |
| `comps/asset-usdt.html` | A USD stable measured against USDC: one event (E-0014) with its hour-by-hour close-up, a wick that didn't count, event facts |
| `comps/badges.html` | Badge states (on par, drifting, event open, stale) in inline, card and chart sizes, on foreign pages, plus JSON and RSS feed samples |

Shared files: `comps/parity.css` (tokens and components), `comps/parity.js` (sample data, zoned scale, chart and
badge drawing), `comps/fonts/` (Atkinson Hyperlegible Next and Mono, OFL).

## Screenshots

`node design/shoot.mjs [comp ...]` drives headless Chrome over CDP and writes `shots/<comp>-<1440|390>-<light|dark>.png`
(full page; 390 is a 2x mobile viewport) and `shots/<comp>-1440-<theme>-fold.png`. It logs JS errors and any
horizontal overflow.

## Decisions

See `../DESIGN.md` for tokens, gap notation, zones vs event tiers, measured vs estimated, badge sizes and states,
motion and states. Product context is in `../PRODUCT.md`.
