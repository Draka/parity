// What the pages derive from the API payloads: states, groups, sentences. Pure, importable on the client.
import { m } from '#lib/paraglide/messages.js';
import { levelBp } from '#lib/charts/zones.js';
import { absPct, duration, gapBp } from '#lib/format.js';
import { pl } from '#lib/phrase.js';
import { ASSETS, assetBySymbol } from '#lib/peg/registry.js';

/** A reading older than this many hours is Stale (DESIGN.md: no new hourly close for more than 2 hours). */
export const STALE_HOURS = 2;

/** Asset classes in their fixed order. */
export const GROUPS = /** @type {const} */ (['usd-stable', 'eur-stable', 'btc-wrapper', 'lst']);
export const GROUP_KEY = { 'usd-stable': 'usd', 'eur-stable': 'eur', 'btc-wrapper': 'btc', lst: 'sol' };
/** @param {string} cls */
export const groupName = (cls) => ({ 'usd-stable': m.group_usd(), 'eur-stable': m.group_eur(), 'btc-wrapper': m.group_btc(), lst: m.group_sol() })[/** @type {'lst'} */ (cls)];

/**
 * Precedence: Stale > Event (open) > zone.
 * @param {{ live: { gap_bp: number, age_hours: number } | null, state: string }} a
 * @returns {'stale' | 'event' | 'par' | 'drift' | 'strain' | 'break'}
 */
export function stateOf(a) {
	if (!a.live || a.live.age_hours > STALE_HOURS) return 'stale';
	if (a.state === 'event') return 'event';
	return levelBp(a.live.gap_bp);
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

/** "USDC, at par" / "USDT, as a pair" / "Fair value · 1.31481 SOL". @param {any} a an asset summary @param {(n: number, d: number) => string} fmt */
export function measuredAgainst(a, fmt) {
	const sym = a.symbol;
	if (sym === 'USDC' || sym === 'USDT') return m.ref_as_pair({ ref: a.reference.unit });
	if (sym === 'USDe') return m.ref_via_pyusd();
	if (a.reference.kind === 'par') return m.ref_at_par({ ref: a.reference.unit });
	if (a.reference.kind === 'fx') return a.price?.ref_usd ? m.ref_euro_rate({ usd: fmt(a.price.ref_usd, 4) }) : m.ref_euro_cap();
	if (a.reference.kind === 'btc') return a.price?.ref_usd ? m.ref_btc_price({ usd: fmt(a.price.ref_usd, 0) }) : m.ref_bitcoin_cap();
	return a.price?.fair_in_ref ? m.ref_fair_rate({ rate: fmt(a.price.fair_in_ref, 5) }) : m.ref_fair_cap();
}

/** @param {{ symbol: string, direction: string }} e */
export const dirWord = (e) => (e.direction === 'below' ? m.dir_below() : m.dir_above());

/**
 * One line for an event: "USDT below USDC, 0.54% off its normal · 3 of 3 pools".
 * @param {{ symbol: string, direction: string, peak_bp: number, max_pools: number, confidence: string, usd_volume: number }} e @param {(usd: number) => string} money
 */
export function eventLine(e, money) {
	const off = m.event_off_normal({ pct: absPct(e.peak_bp / 100) });
	const pools = e.confidence === 'single_pool' ? m.event_one_pool() : pl('event_pools', e.max_pools);
	return { who: e.symbol, text: `${dirWord(e)} ${refPhrase(e.symbol)}, ${off} · ${pools}`, volume: money(e.usd_volume) };
}

/** Why a near miss did not count, as a sentence. @param {{ reason: string, needed: number, hours: number, peak_bp: number, pools: number, threshold_bp: number }} mm */
export function missText(mm) {
	const off = absPct(mm.peak_bp / 100);
	if (mm.reason === 'too_short') return m.miss_too_short_long({ pct: off, hours: pl('hours_n', mm.hours), needed: mm.needed });
	if (mm.reason === 'pools_disagree') return m.miss_pools_long({ pct: off });
	return m.miss_floor_long({ pct: off, usd: mm.needed });
}
/** Short reason word for tables. @param {{ reason: string, hours: number }} mm */
export const missWord = (mm) => (mm.reason === 'too_short' ? duration(mm.hours) : mm.reason === 'pools_disagree' ? m.miss_word_pools() : m.miss_word_floor());

/** Hours an event lasted (qualifying hours). @param {{ hours: number }} e */
export const lasted = (e) => duration(e.hours);

export { gapBp };
