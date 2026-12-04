// Per-pool hourly gaps: turns OHLCV candles (token mode, volume in partner units) into rows of gaps in bp versus the
// asset's reference unit (docs/DATA.md 1.3). The close happens at the END of a candle, so every reference is read at start + 1 h.
// A market reference (bitcoin, SOL in USD) is read AT that close and never carried forward to it: the open hour and an hour whose
// closing reference is not published yet have no BTC-wrapper gap (refs.js `atClose`).
import { eurUsd, partnerUsd, refClose } from './refs.js';
import { H } from './math.js';

/** @typedef {[number, number, number, number, number, number]} Candle ts, o, h, l, c, v */

/** Candles into a map by hour start. @param {number[][]} list @returns {Map<number, { c: number, v: number }>} */
export function candleMap(list) {
	const m = new Map();
	for (const k of list) m.set(k[0], { c: Number(k[4]), v: Number(k[5]) });
	return m;
}

/**
 * Price of the asset in its reference unit for one pool close.
 * @param {import('./registry.js').AssetDef} asset
 * @param {{ partner: string }} pool
 * @param {number} c close in partner units
 * @param {number} tEnd candle start + 1 h
 * @param {{ refs: import('./refs.js').Refs, fair: import('./fair.js').FairModel | null, pyusdGapBp: (t: number) => number }} ctx
 * @returns {number} price in reference units (1 = at par / at fair rate)
 */
export function priceInRef(asset, pool, c, tEnd, ctx) {
	switch (asset.symbol) {
		case 'USDC':
		case 'PYUSD':
			return c;
		case 'USDT':
			// The pools are priced once as USDC in USDT; USDT in USDC is the inverse
			return 1 / c;
		case 'USDe':
			return pool.partner === 'PYUSD' ? c * (1 + ctx.pyusdGapBp(tEnd - H) / 1e4) : c;
		case 'EURC':
			return c / eurUsd(ctx.refs, tEnd);
		case 'cbBTC':
		case 'WBTC':
			// The pool close and the bitcoin (and SOL) price must be from the same moment, the close at tEnd
			if (pool.partner === 'USDC') return c / refClose(ctx.refs, 'btcUsd', tEnd);
			if (pool.partner === 'SOL') return (c * refClose(ctx.refs, 'solUsd', tEnd)) / refClose(ctx.refs, 'btcUsd', tEnd);
			return NaN;
		default:
			return ctx.fair ? c / ctx.fair.rateAt(tEnd) : NaN;
	}
}

/**
 * Rows of per-pool gaps for hours [start, end] (hour starts). Missing hours are unknown: nothing is carried forward.
 * @param {import('./registry.js').AssetDef} asset
 * @param {Map<string, Map<number, { c: number, v: number }>>} candles pool address -> hour start -> close/volume
 * @param {{ refs: import('./refs.js').Refs, fair: import('./fair.js').FairModel | null, pyusdGapBp: (t: number) => number }} ctx
 * @param {number} start @param {number} end
 * @returns {import('./rule.js').Row[]}
 */
export function buildRows(asset, candles, ctx, start, end) {
	/** @type {import('./rule.js').Row[]} */
	const rows = [];
	for (let t = start; t <= end; t += H) {
		/** @type {import('./rule.js').Item[]} */
		const items = [];
		for (const pool of asset.pools) {
			const k = candles.get(pool.address)?.get(t);
			if (!k) continue;
			const price = priceInRef(asset, pool, k.c, t + H, ctx);
			items.push({ id: pool.address, dex: pool.dex, g: (price - 1) * 1e4, v: k.v * partnerUsd(ctx.refs, pool.partner, t), p: k.c });
		}
		if (items.length) rows.push({ t, items });
	}
	return rows;
}
