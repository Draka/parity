// What the pages derive from the API payloads: states, groups, sentences. Pure, importable on the client.
import { m } from '#lib/paraglide/messages.js';
import { levelBp } from '#lib/charts/zones.js';
import { absPct, dollars, duration, fixed, gapBp, num } from '#lib/format.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { pairBasis } from '#lib/peg/api.js';
import { shownAbsBp } from '#lib/peg/math.js';
import { pl } from '#lib/phrase.js';
import { ASSETS, assetBySymbol } from '#lib/peg/registry.js';

/** A reading older than this many hours is Stale (DESIGN.md: no new hourly close for more than 2 hours). */
export { STALE_HOURS } from '#lib/peg/api.js';

/** Asset classes in their fixed order. */
export const GROUPS = /** @type {const} */ (['usd-stable', 'eur-stable', 'btc-wrapper', 'lst']);
export const GROUP_KEY = { 'usd-stable': 'usd', 'eur-stable': 'eur', 'btc-wrapper': 'btc', lst: 'sol' };
/** @param {string} cls */
export const groupName = (cls) => ({ 'usd-stable': m.group_usd(), 'eur-stable': m.group_eur(), 'btc-wrapper': m.group_btc(), lst: m.group_sol() })[/** @type {'lst'} */ (cls)];

/**
 * Precedence: Stale > Event (open) > the pair's usual basis > zone. "Event" needs an open event (the rule's D hours); a flagged open
 * hour alone never shows it. Staleness comes from the server, which decides it when it answers.
 * @param {{ symbol: string, live: { gap_bp: number, deviation_bp: number | null } | null, stale?: boolean, open_event?: string | null, threshold_bp: number }} a
 * @returns {'stale' | 'event' | 'basis' | 'par' | 'drift' | 'strain' | 'break'}
 */
export function stateOf(a) {
	if (!a.live || a.stale) return 'stale';
	if (a.open_event) return 'event';
	if (pairBasis(a)) return 'basis';
	return levelBp(a.live.gap_bp);
}

/**
 * Off par but within the threshold of its own 7-day normal: the asset sits at its usual basis (LSTs a few bp under fair value, the
 * wrapped bitcoin's reference noise). Not a move. @param {any} a an asset summary
 */
export const atUsualBasis = (a) => !!a.live && a.live.deviation_bp !== null && Math.abs(a.live.deviation_bp) < a.threshold_bp;

/**
 * The hero's status line, counting the USDC/USDT pair once: at par, off par at the usual basis, drifting (off par AND past its
 * threshold from its normal, or no normal yet), the pair at its usual basis, open events, stale.
 * @param {any[]} rows asset summaries with `st` = stateOf
 */
export function heroCounts(rows) {
	const units = rows.filter((r) => r.symbol !== 'USDT');
	const c = { par: 0, basis: 0, drift: 0, pairBasis: false, event: 0, stale: 0 };
	for (const r of units) {
		if (r.st === 'stale') c.stale++;
		else if (r.st === 'event') c.event++;
		else if (r.st === 'basis') c.pairBasis = true;
		else if (r.st === 'par') c.par++;
		else if (atUsualBasis(r)) c.basis++;
		else c.drift++;
	}
	return c;
}

/** @param {string} symbol */
export const slug = (symbol) => symbol.toLowerCase();
/** @param {string} s */
export const symbolOf = (s) => ASSETS.find((a) => a.symbol.toLowerCase() === s.toLowerCase())?.symbol ?? null;

/** The reference named in words, after "below"/"above": "its on-chain fair value", "USDC", "the euro", "bitcoin". @param {string} symbol */
export function refPhrase(symbol) {
	const a = assetBySymbol(symbol);
	if (!a) return '';
	return a.refKind === 'fair' ? m.ref_fair() : a.refKind === 'fx' ? m.ref_euro() : a.refKind === 'btc' ? m.ref_bitcoin() : a.ref;
}

/** Table cell, capitalised: "USDC, at par" / "USDT, as a pair" / "Fair value · 1.31481 SOL" / "Bitcoin · $52,518". @param {any} a an asset summary */
export function refCell(a) {
	const sym = a.symbol;
	if (sym === 'USDC' || sym === 'USDT') return m.ref_as_pair({ ref: a.reference.unit });
	if (sym === 'USDe') return m.ref_via_pyusd();
	if (a.reference.kind === 'par') return m.ref_at_par({ ref: a.reference.unit });
	if (a.reference.kind === 'fx') return a.price?.ref_usd ? m.ref_euro_rate({ usd: dollars(a.price.ref_usd, 4) }) : m.ref_euro_cap();
	if (a.reference.kind === 'btc') return a.price?.ref_usd ? m.ref_btc_price({ usd: dollars(a.price.ref_usd, 0) }) : m.ref_bitcoin_cap();
	return a.price?.fair_in_ref ? m.ref_fair_rate({ rate: fixed(a.price.fair_in_ref, 5) }) : m.ref_fair_cap();
}

/** Inside a sentence ("measured against …"), lower case with an article: "its fair value, 1.31481 SOL", "the euro ($1.0815)". @param {any} a */
export function refSentence(a) {
	const sym = a.symbol;
	if (sym === 'USDC' || sym === 'USDT') return m.ref_s_pair({ ref: a.reference.unit });
	if (sym === 'USDe') return m.ref_s_pyusd();
	if (a.reference.kind === 'par') return m.ref_s_par({ ref: a.reference.unit });
	if (a.reference.kind === 'fx') return a.price?.ref_usd ? m.ref_s_euro_rate({ usd: dollars(a.price.ref_usd, 4) }) : m.ref_euro();
	if (a.reference.kind === 'btc') return a.price?.ref_usd ? m.ref_s_btc_price({ usd: dollars(a.price.ref_usd, 0) }) : m.ref_bitcoin();
	return a.price?.fair_in_ref ? m.ref_s_fair_rate({ rate: fixed(a.price.fair_in_ref, 5) }) : m.ref_fair();
}

/** @param {{ symbol: string, direction: string }} e */
export const dirWord = (e) => (e.direction === 'below' ? m.dir_below() : m.dir_above());

/** Agreeing pools of an event, or the low-confidence note. @param {{ confidence: string, agreeing_pools?: number, pools: any[] }} e */
export const poolsAgree = (e) => (e.confidence === 'single_pool' ? m.event_one_pool() : pl('event_pools', e.agreeing_pools ?? e.pools.length));

/**
 * One line for an event: "below USDC, 0.25% at the peak hour, 0.23% off its normal · 2 pools agree".
 * @param {{ symbol: string, direction: string, peak_bp: number, gap_at_peak_bp: number, confidence: string, agreeing_pools?: number, pools: any[], usd_volume: number }} e @param {(usd: number) => string} money
 */
export function eventLine(e, money) {
	const off = m.event_vs_normal({ pct: absPct(e.peak_bp / 100), dir: dirWord(e) });
	const at = shownAbsBp(e.gap_at_peak_bp) === 0 ? m.event_at_ref({ ref: refPhrase(e.symbol) }) : m.event_gap_at_peak({ pct: absPct(e.gap_at_peak_bp / 100), dir: e.gap_at_peak_bp < 0 ? m.dir_below() : m.dir_above(), ref: refPhrase(e.symbol) });
	return { who: e.symbol, text: `${at}, ${off} · ${poolsAgree(e)}`, volume: money(e.usd_volume) };
}

/** Why a near miss did not count, as a sentence. @param {{ reason: string, needed: number, hours: number, peak_bp: number, pools: number, threshold_bp: number }} mm */
export function missText(mm) {
	const off = absPct(mm.peak_bp / 100);
	if (mm.reason === 'too_short') return m.miss_too_short_long({ pct: off, hours: pl('hours_n', mm.hours), needed: pl('hours_n', mm.needed) });
	if (mm.reason === 'pools_disagree') return m.miss_pools_long({ pct: off });
	if (mm.reason === 'alone_below_solo_floor') return m.miss_solo_long({ pct: off, usd: num(mm.needed) });
	if (mm.reason === 'thin_volume') return m.miss_thin_long({ pct: off, usd: num(mm.needed) });
	return m.miss_floor_long({ pct: off, usd: num(mm.needed) });
}
/** Short reason for chart labels. @param {{ reason: string, needed: number, hours: number }} mm */
export function missShort(mm) {
	if (mm.reason === 'too_short') return m.miss_too_short({ hours: mm.hours, needed: mm.needed });
	if (mm.reason === 'pools_disagree') return m.miss_pools({ needed: mm.needed });
	if (mm.reason === 'below_volume_floor') return m.miss_floor({ usd: num(mm.needed) });
	return m.miss_solo({ usd: num(mm.needed) });
}
/** Short reason word for tables. @param {{ reason: string, hours: number }} mm */
export const missWord = (mm) => (mm.reason === 'too_short' ? duration(mm.hours) : mm.reason === 'pools_disagree' ? m.miss_word_pools() : m.miss_word_floor());

/** Hours an event lasted (qualifying hours). @param {{ hours: number }} e */
export const lasted = (e) => duration(e.hours);

/** "73%", "72.7%", "100%": one decimal unless whole; the score is already rounded down, so under 100 never shows 100. @param {number | null} v */
export const parPct = (v) => {
	if (v === null || v === undefined) return '—';
	const d = Number.isInteger(v) ? 0 : 1;
	return new Intl.NumberFormat(getLocale(), { style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }).format(v / 100);
};

export { gapBp };

/** Why a size figure shows "—" (never $0). @param {string | null | undefined} code */
export const unknownText = (code) =>
	code === 'pools_unavailable' ? m.unknown_pools_live() : code === 'pool_liquidity_missing' ? m.unknown_pool_liq() : code === 'supply_unavailable' ? m.unknown_supply() : code === 'no_usd_reference' ? m.unknown_no_usd() : code === 'no_reading' ? m.unknown_no_reading() : '';
