// USDC/USDT and the common-mode detector (docs/DATA.md 1.4).
//  - USDC and USDT are mirror images on chain (USDC priced in USDT), so they are one RELATIVE pair, never two independent pegs.
//    Their absolute USD value comes from CoinGecko's off-chain price, shown beside the pair and labelled off-chain.
//  - A pair event is attributed by the off-chain move of each coin; when both are flat it is a "pair dislocation".
//  - Everything else is measured against USDC at par: if USDC itself depegs by x, every USDC-quoted stable moves together.
//    When PYUSD, USDT and USDe all sit at least T from their baselines on the same side in one hour, that hour is "USD anchor suspect (USDC)".
//    Untested on real data (no USDC depeg exists in the window): an annotation, not a gate.
//  - The same check for the two bitcoin wrappers: both measured against one CoinGecko bitcoin price, so cbBTC and WBTC qualifying together
//    by a similar amount is "BTC reference suspect".
import { H } from './math.js';

/**
 * Off-chain anchor beside the pair row.
 * @param {{ usdc?: number, tether?: number } | null} usd CoinGecko USD prices of usd-coin and tether
 * @returns {{ source: 'coingecko-offchain', usdc_usd: number | null, usdt_usd: number | null, usdc_bp: number | null, usdt_bp: number | null } | null}
 */
export function pairAnchor(usd) {
	if (!usd) return null;
	const bp = (/** @type {number | undefined} */ v) => (v ? +((v - 1) * 1e4).toFixed(1) : null);
	return { source: 'coingecko-offchain', usdc_usd: usd.usdc ?? null, usdt_usd: usd.tether ?? null, usdc_bp: bp(usd.usdc), usdt_bp: bp(usd.tether) };
}

/**
 * Attributes a pair event by the off-chain hourly USD price of each coin: a coin "moved" if, between the hour before the event and the
 * event's end, its price strayed at least `T` bp from where it started.
 * @param {{ start: number, end: number }} ev
 * @param {{ usdc: Map<number, number>, usdt: Map<number, number> } | null} offchain hourly CoinGecko USD prices by hour start
 * @param {number} T
 * @returns {{ kind: 'usdc' | 'usdt' | 'both' | 'pair_dislocation' | 'unknown', usdc_move_bp: number | null, usdt_move_bp: number | null }}
 */
export function attributePairEvent(ev, offchain, T = 15) {
	if (!offchain) return { kind: 'unknown', usdc_move_bp: null, usdt_move_bp: null };
	/** @param {Map<number, number>} m */
	const move = (m) => {
		const base = m.get(ev.start - H);
		if (!base) return null;
		let best = 0;
		for (let t = ev.start; t <= ev.end; t += H) {
			const v = m.get(t);
			if (v && Math.abs(v / base - 1) > Math.abs(best)) best = v / base - 1;
		}
		return +(best * 1e4).toFixed(1);
	};
	const a = move(offchain.usdc);
	const b = move(offchain.usdt);
	if (a === null || b === null) return { kind: 'unknown', usdc_move_bp: a, usdt_move_bp: b };
	const ma = Math.abs(a) >= T;
	const mb = Math.abs(b) >= T;
	const kind = ma && mb ? 'both' : ma ? 'usdc' : mb ? 'usdt' : 'pair_dislocation';
	return { kind, usdc_move_bp: a, usdt_move_bp: b };
}

/**
 * Hours in which every one of `names` deviates at least T from its baseline on the same side, and (with `maxSpread`) by amounts
 * within `maxSpread` bp of one another.
 * @param {Record<string, Map<number, number>>} devByAsset hour start -> deviation bp (only hours with a baseline)
 * @param {number} T
 * @param {string[]} [names] default PYUSD, USDT, USDe (the USDC-quoted stables)
 * @param {number} [maxSpread]
 * @returns {{ start: number, end: number, direction: 'below' | 'above' }[]} merged runs of consecutive hours
 */
export function commonMode(devByAsset, T = 15, names = ['PYUSD', 'USDT', 'USDe'], maxSpread = Infinity) {
	const maps = names.map((n) => devByAsset[n]);
	if (maps.some((m) => !m)) return [];
	/** @type {{ start: number, end: number, direction: 'below' | 'above' }[]} */
	const out = [];
	for (const t of [...maps[0].keys()].sort((x, y) => x - y)) {
		const ds = maps.map((m) => m.get(t));
		if (ds.some((d) => d === undefined || Math.abs(d) < T)) continue;
		const s = Math.sign(/** @type {number} */ (ds[0]));
		if (!ds.every((d) => Math.sign(/** @type {number} */ (d)) === s)) continue;
		const vals = /** @type {number[]} */ (ds);
		if (Math.max(...vals) - Math.min(...vals) > maxSpread) continue;
		const last = out.at(-1);
		const dir = s < 0 ? 'below' : 'above';
		if (last && last.end === t && last.direction === dir) last.end = t + H;
		else out.push({ start: t, end: t + H, direction: dir });
	}
	return out;
}

/**
 * BTC reference check: hours in which cbBTC and WBTC both QUALIFY (at least T from their own normals with their pools agreeing) on the
 * same side, by amounts within T of each other. Two custodians and two sets of pools moving together point at the bitcoin price they are
 * both measured against. An annotation and a guard on the live state, never a gate on events.
 * @param {Record<string, Map<number, number>>} flaggedByAsset hour start -> deviation bp, qualifying hours only
 * @param {number} T
 */
export const btcCommonMode = (flaggedByAsset, T = 50) => commonMode(flaggedByAsset, T, ['cbBTC', 'WBTC'], T);

/**
 * Marks events that overlap a common-mode run.
 * @param {{ start: number, end: number }[]} events @param {{ start: number, end: number }[]} runs
 */
export const overlapsCommonMode = (events, runs) => events.map((e) => runs.some((r) => e.start < r.end && e.end > r.start));
