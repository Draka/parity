// Reference prices for converting pool prices into the reference unit: BTC/USD, BTC/EUR and SOL/USD, hourly, from CoinGecko's
// off-chain market_chart (docs/DATA.md 1.3). They convert units only; they never create or end an event.
import { H, median } from './math.js';

/** A reference point more than this many seconds after the hour start does not price a close at that hour start (docs/DATA.md 1.3). */
export const REF_MAX_OFFSET = 10 * 60;

/**
 * Hourly reference prices keyed by hour start (unix s), plus what is needed to tell a published close from one not yet covered:
 * `newest` is the time of the newest point (unix s), `late` the hours whose only points are more than REF_MAX_OFFSET after the start.
 * @typedef {Map<number, number> & { newest?: number, late?: Set<number> }} HourSeries
 */

/**
 * CoinGecko `prices: [[ms, price], ...]` into a map keyed by hour start (unix s). When several points fall in one hour
 * (5-minute data in the last day) the one closest to the hour start wins, because candle closes are aligned to the hour.
 * @param {...[number, number][]} chunks
 * @returns {HourSeries}
 */
export function hourMap(...chunks) {
	/** @type {Map<number, { off: number, price: number }>} */
	const best = new Map();
	let newest = -Infinity;
	for (const chunk of chunks)
		for (const [ms, price] of chunk) {
			if (!Number.isFinite(price)) continue;
			const sec = ms / 1000;
			const hour = Math.floor(sec / H) * H;
			const off = sec - hour;
			if (sec > newest) newest = sec;
			const cur = best.get(hour);
			if (!cur || off < cur.off) best.set(hour, { off, price });
		}
	const late = new Set([...best].filter(([, v]) => v.off > REF_MAX_OFFSET).map(([k]) => k));
	return Object.assign(new Map([...best].map(([k, v]) => [k, v.price])), { newest, late });
}

/**
 * @typedef {object} Refs
 * @property {HourSeries} btcUsd
 * @property {HourSeries} btcEur
 * @property {HourSeries} solUsd
 */

/** Last known value at or before hour `t`, looking back at most 5 hours (a missing hour is carried, a long hole is NaN). @param {Map<number, number>} m @param {number} t */
export function at(m, t) {
	for (let k = 0; k < 6; k++) {
		const v = m.get(t - k * H);
		if (v) return v;
	}
	return NaN;
}

/** @param {Refs} refs @param {'btcUsd' | 'btcEur' | 'solUsd'} name @param {number} t */
export const ref = (refs, name, t) => at(refs[name], t);

/**
 * The reference that prices a candle CLOSE at `t` (an hour boundary): the point published at that moment (within REF_MAX_OFFSET after
 * it). A close the series does not cover yet (the open hour, or the hour that just closed before CoinGecko published its point) is NaN:
 * an older hour's price is never carried forward to it, because a fresh pool close against a stale reference is a timing artefact, not
 * a gap (during a fast bitcoin move, 10 minutes of lag is tens of bp). A hole inside the published history is carried as `at` does.
 * @param {HourSeries} m @param {number} t
 */
export function atClose(m, t) {
	const v = m.get(t);
	if (v && !m.late?.has(t)) return v;
	if (m.newest !== undefined && m.newest < t + H) return NaN;
	return at(m, t);
}

/** @param {Refs} refs @param {'btcUsd' | 'btcEur' | 'solUsd'} name @param {number} t */
export const refClose = (refs, name, t) => atClose(refs[name], t);

/**
 * EUR/USD at hour `t`: the trailing 12 h median of bitcoin_usd / bitcoin_eur. A median is required: the raw ratio jumps 25 bp or more
 * in single hours (CoinGecko's EUR conversion glitched 1.1569 -> 1.1472 for 4 hours on 2026-08-16).
 * @param {Refs} refs @param {number} t
 */
export function eurUsd(refs, t) {
	/** @type {number[]} */
	const a = [];
	for (let k = 0; k < 12; k++) {
		const v = ref(refs, 'btcUsd', t - k * H) / ref(refs, 'btcEur', t - k * H);
		if (Number.isFinite(v)) a.push(v);
	}
	return median(a);
}

/** Raw (unfiltered) EUR/USD from BTC, kept only so tests can show what the median removes. @param {Refs} refs @param {number} t */
export const eurUsdRaw = (refs, t) => ref(refs, 'btcUsd', t) / ref(refs, 'btcEur', t);

/**
 * Partner token price in USD at hour `t` (for turning token-mode volume into USD).
 * @param {Refs} refs @param {string} partner @param {number} t
 */
export function partnerUsd(refs, partner, t) {
	switch (partner) {
		case 'SOL': return ref(refs, 'solUsd', t);
		case 'cbBTC':
		case 'WBTC': return ref(refs, 'btcUsd', t);
		default: return 1; // USDC, USDT, PYUSD, USDG
	}
}
