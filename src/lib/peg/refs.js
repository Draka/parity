// Reference prices for converting pool prices into the reference unit: BTC/USD, BTC/EUR and SOL/USD, hourly, from CoinGecko's
// off-chain market_chart (docs/DATA.md 1.3). They convert units only; they never create or end an event.
import { H, median } from './math.js';

/**
 * CoinGecko `prices: [[ms, price], ...]` into a map keyed by hour start (unix s). When several points fall in one hour
 * (5-minute data in the last day) the one closest to the hour start wins, because candle closes are aligned to the hour.
 * @param {...[number, number][]} chunks
 * @returns {Map<number, number>}
 */
export function hourMap(...chunks) {
	/** @type {Map<number, { off: number, price: number }>} */
	const best = new Map();
	for (const chunk of chunks)
		for (const [ms, price] of chunk) {
			if (!Number.isFinite(price)) continue;
			const sec = ms / 1000;
			const hour = Math.floor(sec / H) * H;
			const off = sec - hour;
			const cur = best.get(hour);
			if (!cur || off < cur.off) best.set(hour, { off, price });
		}
	return new Map([...best].map(([k, v]) => [k, v.price]));
}

/**
 * @typedef {object} Refs
 * @property {Map<number, number>} btcUsd
 * @property {Map<number, number>} btcEur
 * @property {Map<number, number>} solUsd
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
