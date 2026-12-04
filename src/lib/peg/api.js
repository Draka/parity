// Response shapes of the JSON API, built from an engine result plus live inputs. Pure: no network, no clock.
import { ASSETS, RULE, assetBySymbol } from './registry.js';
import { pairAnchor } from './pair.js';
import { formatBpUnit } from './format.js';
import { H, round, shownAbsBp } from './math.js';

/** A reading older than this many hours (from its hour's close) is Stale (DESIGN.md: no new hourly close for more than 2 hours). */
export const STALE_HOURS = 2;

export const ATTRIBUTION = 'Data: CoinGecko API (onchain / GeckoTerminal). LST rates from Solana RPC, Jito Kobe API and Marinade API.';

export const RULE_INFO = {
	version: RULE.version,
	calibration: `Calibrated on ${RULE.CALIBRATION}, not validated.`,
	baseline: 'trailing 7-day median of the pool consensus, excluding flagged hours',
	consensus: `plain median of pools with at least $${RULE.POOL_MIN_USD} of volume in the hour ($${RULE.SOLO_MIN_USD} for a lone pool), pool closes more than ${RULE.MAX_PLAUSIBLE_BP} bp from the reference dropped`,
	score: 'Hours at par: the share of measured hours (hours with a pool consensus) in the last 30 and 90 days in which the gap to what the asset is redeemable for was under 0.10% as displayed (the Par zone), one decimal, rounded down. The 95th-percentile absolute gap is shown beside it and breaks ties. Assets measured in under 30% of the hours are not ranked, and USDC and USDT are not ranked at all: on chain they are one pair. bSOL, JupSOL and INF scores rest on an estimated fair-value history and carry the est. tag.'
};

/**
 * USDC/USDT read as a pair: off par, but within the threshold of the pair's own 7-day normal. That is the pair's usual basis, not a
 * move (docs/DATA.md 1.4). Only the pair gets this reading; every other asset keeps its zone. @param {{ symbol: string, live: any, threshold_bp: number }} a
 */
export function pairBasis(a) {
	if (a.symbol !== 'USDC' && a.symbol !== 'USDT') return false;
	const l = a.live;
	return !!l && l.deviation_bp !== null && Math.abs(l.deviation_bp) < a.threshold_bp && shownAbsBp(l.gap_bp) >= 10;
}

/** The UI words of an event severity (feeds and titles use the same ones). */
export const SEVERITY_WORD = { minor: 'Minor event', depeg: 'Depeg', major: 'Major depeg' };

/**
 * @typedef {object} LiveInputs
 * @property {any} [poolsMulti] raw `pools/multi` response
 * @property {any} [simplePrice] raw `/simple/price` response (usd-coin, tether, euro-coin)
 * @property {Record<string, { amount: string, decimals: number }>} [supply]
 */

/** A rounded number, or null when the field is missing or not a number (unknown is never zero). @param {unknown} v */
const finite = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));

/** Live info of the reference pools of one asset, from pools/multi. @param {import('./registry.js').AssetDef} asset @param {any} poolsMulti */
export function livePools(asset, poolsMulti) {
	/** @type {Map<string, any>} */
	const by = new Map((poolsMulti?.data ?? []).map((/** @type {any} */ d) => [d.attributes?.address, d]));
	return asset.pools.map((p) => {
		const d = by.get(p.address);
		const a = d?.attributes;
		const baseIsAsset = d?.relationships?.base_token?.data?.id === `solana_${p.fetchMint}`;
		const price = a ? Number(baseIsAsset ? a.base_token_price_quote_token : a.quote_token_price_base_token) : null;
		return {
			address: p.address,
			dex: p.dex,
			partner: p.partner,
			price_partner: price !== null && Number.isFinite(price) ? price : null,
			liquidity_usd: finite(a?.reserve_in_usd),
			volume_h1_usd: finite(a?.volume_usd?.h1),
			volume_h24_usd: finite(a?.volume_usd?.h24)
		};
	});
}

/** @param {string} symbol @param {LiveInputs} live */
function supplyOf(symbol, live) {
	const s = live.supply?.[symbol];
	return s ? Number(s.amount) / 10 ** s.decimals : null;
}

/** Off-chain CoinGecko anchor beside an asset (pair and EURC only). @param {string} symbol @param {any} simple */
function anchorOf(symbol, simple) {
	if (!simple) return null;
	if (symbol === 'USDC' || symbol === 'USDT') {
		const a = pairAnchor({ usdc: simple['usd-coin']?.usd, tether: simple.tether?.usd });
		if (!a) return null;
		return { source: a.source, unit: 'USD', value: symbol === 'USDC' ? a.usdc_usd : a.usdt_usd, bp: symbol === 'USDC' ? a.usdc_bp : a.usdt_bp, label: 'CoinGecko off-chain USD price' };
	}
	if (symbol === 'EURC') {
		const v = simple['euro-coin']?.eur;
		return v ? { source: 'coingecko-offchain', unit: 'EUR', value: v, bp: round((v - 1) * 1e4, 1), label: 'CoinGecko off-chain EUR price (sanity flag only)' } : null;
	}
	return null;
}

/**
 * Market price in the reference unit and in USD, from the latest consensus gap and values already fetched. Nothing is invented:
 * USD figures exist only where a USD value of the reference is known (SOL, BTC, EUR); the dollar stables are measured in USDC, so they have none.
 * @param {any} r an engine asset result @param {import('./registry.js').AssetDef} a
 */
function priceOf(r, a) {
	if (!r.live) return null;
	const k = 1 + r.live.gap_bp / 1e4;
	const fairRate = r.live.fair_rate;
	const inRef = fairRate ? fairRate * k : k;
	const usd = r.ref_usd === null ? null : inRef * r.ref_usd;
	return {
		unit: a.ref,
		in_ref: +inRef.toFixed(6),
		fair_in_ref: fairRate ?? null,
		ref_usd: r.ref_usd === null ? null : +r.ref_usd.toFixed(4),
		usd: usd === null ? null : +usd.toFixed(4),
		fair_usd: fairRate && r.ref_usd !== null ? +(fairRate * r.ref_usd).toFixed(4) : null
	};
}

/** Last 30 days of the consensus gap, every 3 hours (the last value of each 3 h bucket), for the mini charts: [t, gap bp, normal bp | null]. @param {any} r */
function sparkOf(r) {
	const end = r.rows.at(-1)?.t;
	if (end === undefined) return [];
	const from = end - 30 * 86400;
	/** @type {Map<number, number[]>} */
	const by = new Map();
	for (const h of r.rows) if (h.t >= from) by.set(Math.floor(h.t / (3 * H)) * 3 * H, [h.t, round(h.g, 1), h.base === null ? null : round(h.base, 1)]);
	return [...by.values()];
}

/** Sum of a pool field, or null if any pool's value is unknown (a partial sum would understate it). @param {any[]} pools @param {string} k */
const sumKnown = (pools, k) => (pools.length && pools.every((p) => p[k] !== null) ? pools.reduce((s, p) => s + p[k], 0) : null);

/** @param {any} e an engine event */
const lastEventOut = (e) => (e ? { id: e.id, start: e.start, end: e.end, hours: e.qualifying_hours, span_hours: e.span_hours, peak_bp: e.peak_bp, gap_at_peak_bp: e.gap_at_peak_bp, severity: e.severity, confidence: e.confidence, ongoing: e.ongoing } : null);

/** @param {any} r an engine asset result @param {import('./registry.js').AssetDef} a @param {LiveInputs} live @param {{ spark?: boolean }} [o] */
function summary(r, a, live, { spark = false } = {}) {
	const open = r.events.find((/** @type {any} */ e) => e.ongoing) ?? null;
	const newest = (/** @type {any[]} */ list) => (list.length ? list.reduce((x, y) => (y.start > x.start ? y : x)) : null);
	const last = newest(r.events);
	const pools = livePools(a, live.poolsMulti);
	const supply = supplyOf(a.symbol, live);
	const price = priceOf(r, a);
	const liquidity = live.poolsMulti ? sumKnown(pools, 'liquidity_usd') : null;
	const marketValue = supply !== null && price?.usd ? Math.round(supply * price.usd) : null;
	/** Why a size figure is missing ("—" with a reason, never $0) */
	const unknown = {
		liquidity: liquidity !== null ? null : !live.poolsMulti ? 'pools_unavailable' : 'pool_liquidity_missing',
		supply: supply !== null ? null : 'supply_unavailable',
		market_value: marketValue !== null ? null : supply === null ? 'supply_unavailable' : !price ? 'no_reading' : 'no_usd_reference'
	};
	return {
		symbol: a.symbol,
		name: a.name,
		mint: a.mint,
		class: a.cls,
		reference: { unit: a.ref, kind: a.refKind },
		threshold_bp: a.T,
		min_hours: a.D,
		state: r.state,
		live: r.live,
		anchor: anchorOf(a.symbol, live.simplePrice),
		scores: r.scores,
		fair: r.fair,
		supply,
		price,
		market_value_usd: marketValue,
		liquidity_usd: liquidity,
		unknown,
		...(spark ? { spark: sparkOf(r) } : {}),
		volume_h24_usd: live.poolsMulti ? sumKnown(pools, 'volume_h24_usd') : null,
		pools,
		open_event: open?.id ?? null,
		last_event: lastEventOut(last),
		last_confident_event: lastEventOut(newest(r.events.filter((/** @type {any} */ e) => e.confidence === 'multi_pool'))),
		events_90d: r.events.length,
		notes: r.notes.map((/** @type {any} */ n) => n.code)
	};
}

/**
 * `/api/assets`: the live table.
 * @param {ReturnType<import('./engine.js').computeAll>} result @param {LiveInputs} live
 * @param {{ generatedAt: number, source: string }} meta
 */
export function assetsPayload(result, live, meta) {
	return {
		generated_at: meta.generatedAt,
		as_of: result.asOf,
		stale: false,
		source: meta.source,
		rule: RULE_INFO,
		attribution: ATTRIBUTION,
		pair: {
			members: ['USDC', 'USDT'],
			relative: true,
			anchor: pairAnchor({ usdc: live.simplePrice?.['usd-coin']?.usd, tether: live.simplePrice?.tether?.usd }),
			note: 'On chain USDC and USDT are mirror images of one pair: the gap is a relative basis, not two pegs. Their absolute USD value is the off-chain CoinGecko price beside it.'
		},
		common_mode: result.commonMode,
		btc_common_mode: result.btcCommonMode,
		assets: ASSETS.filter((a) => result.assets[a.symbol]).map((a) => summary(result.assets[a.symbol], a, live, { spark: true }))
	};
}

/** Near misses out: the same fields as the engine, newest first. @param {any} m an engine near miss */
export function missOut(m) {
	return {
		id: m.id, symbol: m.symbol, start: m.start, end: m.end, hours: m.hours, direction: m.direction, peak_bp: m.peak_bp, gap_at_peak_bp: m.gap_at_peak_bp,
		baseline_bp: m.baseline_bp, threshold_bp: m.T, reason: m.reason, needed: m.needed, pools: m.pools, usd_volume: m.usd_volume
	};
}

/** @param {any[]} list @param {number} cap */
const newest = (list, cap) => [...list].sort((a, b) => b.start - a.start || a.symbol.localeCompare(b.symbol)).slice(0, cap).map(missOut);

/** @param {any} e an engine event */
export function eventOut(e) {
	return {
		id: e.id, symbol: e.symbol, start: e.start, end: e.end, direction: e.direction, severity: e.severity, threshold_bp: e.T,
		peak_bp: e.peak_bp, peak_t: e.peak_t, gap_at_peak_bp: e.gap_at_peak_bp, baseline_bp: e.baseline_bp,
		hours: e.qualifying_hours, span_hours: e.span_hours, usd_volume: e.usd_volume, max_pools: e.max_pools,
		confidence: e.confidence, pools: e.pools, agreeing_pools: e.max_agreeing ?? e.pools.length, ongoing: e.ongoing, estimated: !!e.estimated, episode: e.episode, annotations: e.annotations,
		title: eventTitle({ ...e, hours: e.qualifying_hours })
	};
}

/**
 * `/api/asset/[symbol]`: 90 day hourly series, events, notes.
 * @param {ReturnType<import('./engine.js').computeAll>} result @param {string} symbol @param {LiveInputs} live
 * @param {{ generatedAt: number, source: string }} meta
 */
export function assetPayload(result, symbol, live, meta) {
	const a = assetBySymbol(symbol);
	const r = a && result.assets[symbol];
	if (!a || !r) return null;
	const fair = r.model;
	return {
		generated_at: meta.generatedAt,
		as_of: result.asOf,
		stale: false,
		source: meta.source,
		rule: RULE_INFO,
		attribution: ATTRIBUTION,
		...summary(r, a, live),
		pair: a.symbol === 'USDC' || a.symbol === 'USDT' ? pairAnchor({ usdc: live.simplePrice?.['usd-coin']?.usd, tether: live.simplePrice?.tether?.usd }) : null,
		window: { from: result.endHour - result.days * 86400, to: result.endHour, days: result.days },
		series: r.rows.map((/** @type {any} */ h) => {
			/** @type {Record<string, any>} */
			const o = { t: h.t, gap: round(h.g, 1), base: h.base === null ? null : round(h.base, 1), dev: h.dev === null ? null : round(h.dev, 1), pools: h.n, usd: Math.round(h.v), flagged: h.flagged };
			if (fair) {
				o.fair = +fair.rateAt(h.t + H).toFixed(6);
				o.estimated = fair.estimated;
			}
			return o;
		}),
		events: r.events.map(eventOut),
		near_misses_count: r.misses.length,
		near_misses: newest(r.misses, 40),
		notes: r.notes,
		// Cross-asset context, the same as /api/assets: the rank above comes from the shared full computation too
		common_mode: ['PYUSD', 'USDT', 'USDe'].includes(a.symbol) ? result.commonMode : [],
		btc_common_mode: a.cls === 'btc-wrapper' ? result.btcCommonMode : []
	};
}

/**
 * `/api/events`
 * @param {ReturnType<import('./engine.js').computeAll>} result
 * @param {{ generatedAt: number, source: string }} meta
 */
export function eventsPayload(result, meta) {
	return {
		generated_at: meta.generatedAt,
		as_of: result.asOf,
		stale: false,
		source: meta.source,
		rule: RULE_INFO,
		attribution: ATTRIBUTION,
		window_days: result.days,
		count: result.events.length,
		events: result.events.map(eventOut),
		near_misses_count: Object.values(result.assets).reduce((n, a) => n + a.misses.length, 0),
		near_misses: newest(Object.values(result.assets).flatMap((a) => a.misses), 80)
	};
}

/** The reference in an English sentence, after "below"/"above". @param {string} symbol @param {boolean} [estimated] */
export function refWords(symbol, estimated = false) {
	const a = assetBySymbol(symbol);
	if (!a) return 'its reference';
	if (a.refKind === 'fair') return estimated ? 'its estimated fair value' : 'its fair value';
	if (a.refKind === 'fx') return 'the euro';
	if (a.refKind === 'btc') return 'bitcoin';
	return a.ref;
}

/** "0.47%" (two decimals, as displayed). @param {number} bp */
const pctWords = (bp) => `${(shownAbsBp(bp) / 100).toFixed(2)}%`;

/**
 * One-line title of an event. It states each quantity under its own name: the gap to the reference at the peak hour, and how far that
 * hour was past the asset's 7-day normal (the number the rule tests). E.g.
 * "EURC: Minor event, 9 h. 0.47% below the euro at the peak hour, 0.44% below its 7-day normal (single pool, low confidence)".
 * @param {{ symbol: string, peak_bp: number, gap_at_peak_bp: number, hours: number, severity: string, confidence?: string, ongoing?: boolean, estimated?: boolean, annotations?: any[] }} e
 */
export function eventTitle(e) {
	const ref = refWords(e.symbol, !!e.estimated);
	const gapPart = shownAbsBp(e.gap_at_peak_bp) === 0 ? `At ${ref} at the peak hour` : `${pctWords(e.gap_at_peak_bp)} ${e.gap_at_peak_bp < 0 ? 'below' : 'above'} ${ref} at the peak hour`;
	const devPart = `${pctWords(e.peak_bp)} ${e.peak_bp < 0 ? 'below' : 'above'} its 7-day normal`;
	const tags = [];
	if (e.confidence === 'single_pool') tags.push('single pool, low confidence');
	const pair = e.annotations?.find((x) => x.code === 'pair_event' && x.label);
	if (pair) tags.push(pair.label);
	const word = SEVERITY_WORD[/** @type {'minor'} */ (e.severity)] ?? 'Event';
	return `${e.symbol}: ${word}${e.ongoing ? ' open' : ''}, ${e.hours} h. ${gapPart}, ${devPart}${tags.length ? ` (${tags.join('; ')})` : ''}`;
}

/** The same quantities in basis points, for the feed summary. @param {{ peak_bp: number, gap_at_peak_bp: number, baseline_bp: number }} e */
export const eventBp = (e) => ({ gap: formatBpUnit(e.gap_at_peak_bp), normal: formatBpUnit(e.baseline_bp), past: formatBpUnit(e.peak_bp) });
