// LST fair value: SOL each token redeems for. Current rates are decoded from on-chain accounts (docs/DATA.md section 4);
// history is exact for JitoSOL (Jito Kobe) and mSOL (Marinade API) and a labelled estimate for bSOL, JupSOL and INF.
import { DAY, H } from './math.js';

const YEAR = 365 * DAY;

/**
 * SPL stake pool (JitoSOL, bSOL, JupSOL): total_lamports u64 LE at offset 258, pool_token_supply u64 LE at 266, last_update_epoch at 274.
 * @param {Uint8Array} data @returns {{ rate: number, totalLamports: string, poolTokenSupply: string, lastUpdateEpoch: string }}
 */
export function decodeStakePool(data) {
	const b = Buffer.from(data);
	const totalLamports = b.readBigUInt64LE(258);
	const supply = b.readBigUInt64LE(266);
	return { rate: Number(totalLamports) / Number(supply), totalLamports: totalLamports.toString(), poolTokenSupply: supply.toString(), lastUpdateEpoch: b.readBigUInt64LE(274).toString() };
}

/**
 * Marinade state: msol_price u64 LE at offset 512, SOL per mSOL = value / 2^32.
 * @param {Uint8Array} data @returns {{ rate: number }}
 */
export function decodeMarinade(data) {
	return { rate: Number(Buffer.from(data).readBigUInt64LE(512)) / 2 ** 32 };
}

/**
 * Sanctum Infinity pool state: total_sol_value u64 LE (lamports) at offset 0, divided by the INF supply (raw units, 9 decimals).
 * @param {Uint8Array} data @param {string | bigint} supplyRaw @returns {{ rate: number, totalSolValue: string }}
 */
export function decodeInfinity(data, supplyRaw) {
	const total = Buffer.from(data).readBigUInt64LE(0);
	return { rate: Number(total) / Number(supplyRaw), totalSolValue: total.toString() };
}

/**
 * @typedef {object} ChainRaw
 * @property {number} fetchedAt unix seconds
 * @property {number} [slot]
 * @property {Record<string, string>} accounts base64 account data for JitoSOL, bSOL, JupSOL, mSOL, INF
 * @property {Record<string, { amount: string, decimals: number }>} supply getTokenSupply per symbol
 */

/**
 * Current SOL-per-token rate for the five LSTs.
 * @param {ChainRaw} raw
 * @returns {Record<string, { rate: number, at: number, source: string }>}
 */
export function decodeFairNow(raw) {
	/** @type {Record<string, { rate: number, at: number, source: string }>} */
	const out = {};
	const buf = (/** @type {string} */ k) => Buffer.from(raw.accounts[k], 'base64');
	for (const s of ['JitoSOL', 'bSOL', 'JupSOL']) out[s] = { rate: decodeStakePool(buf(s)).rate, at: raw.fetchedAt, source: 'spl-stake-pool' };
	out.mSOL = { rate: decodeMarinade(buf('mSOL')).rate, at: raw.fetchedAt, source: 'marinade' };
	out.INF = { rate: decodeInfinity(buf('INF'), raw.supply.INF.amount).rate, at: raw.fetchedAt, source: 'sanctum-infinity' };
	return out;
}

/** Piecewise-linear value at `t`, clamped at both ends. @param {[number, number][]} pts ascending by time @param {number} t */
export function interp(pts, t) {
	let lo = 0;
	let hi = pts.length - 1;
	if (t >= pts[hi][0]) return pts[hi][1];
	if (t <= pts[0][0]) return pts[0][1];
	while (hi - lo > 1) {
		const mid = (lo + hi) >> 1;
		if (pts[mid][0] <= t) lo = mid;
		else hi = mid;
	}
	const f = (t - pts[lo][0]) / (pts[hi][0] - pts[lo][0]);
	return pts[lo][1] + f * (pts[hi][1] - pts[lo][1]);
}

/**
 * Jito Kobe `stake_pool_stats` (daily) into rate points: rate = tvl (lamports) / supply (tokens) / 1e9.
 * @param {{ tvl: { data: number, date: string }[], supply: { data: number }[] }} kobe @returns {[number, number][]}
 */
export function jitoPoints(kobe) {
	return kobe.tvl.map((x, i) => /** @type {[number, number]} */ ([Date.parse(x.date) / 1000, x.data / kobe.supply[i].data / 1e9])).sort((a, b) => a[0] - b[0]);
}

/**
 * Marinade `/msol/apy/{N}d` rows into rate points (start of each row, plus the end of the newest row).
 * @param {{ n: number, start_time: string, start_price: number, end_time: string, end_price: number }[]} rows @returns {[number, number][]}
 */
export function marinadePoints(rows) {
	const newest = rows.reduce((a, r) => (r.n < a.n ? r : a));
	/** @type {[number, number][]} */
	const pts = rows.map((r) => [Date.parse(r.start_time) / 1000, r.start_price]);
	pts.push([Date.parse(newest.end_time) / 1000, newest.end_price]);
	return pts.sort((a, b) => a[0] - b[0]);
}

/**
 * Trailing continuous growth rate per year of an exact series: ln(rate_now / rate_30d_ago) / (30 / 365).
 * @param {(t: number) => number} rateAt @param {number} now @param {number} [days]
 */
export function growthRate(rateAt, now, days = 30) {
	return Math.log(rateAt(now) / rateAt(now - days * DAY)) / ((days * DAY) / YEAR);
}

/**
 * Error of a back-projected rate measured on mSOL (where the truth is known), docs/DATA.md 4.1:
 * mean 1.1 / 3.0 / 9.9 bp and max 2.4 / 7.0 / 29.4 bp over 30 / 90 / 190 days.
 * @param {number} ageDays @returns {{ mean_bp: number, max_bp: number }}
 */
export function estimateBand(ageDays) {
	if (ageDays <= 30) return { mean_bp: 1.1, max_bp: 2.4 };
	if (ageDays <= 90) return { mean_bp: 3.0, max_bp: 7.0 };
	return { mean_bp: 9.9, max_bp: 29.4 };
}

/**
 * @typedef {object} FairModel
 * @property {'exact' | 'estimate'} kind
 * @property {(t: number) => number} rateAt SOL per token at unix second `t`
 * @property {boolean} estimated true when `rateAt` is a back-projection
 * @property {number} now the instant the current exact rate was read
 * @property {number} rateNow
 * @property {number} [growth] annual continuous growth used for the back-projection
 */

/**
 * Builds the fair-rate function of one LST.
 * - exact history (JitoSOL, mSOL): interpolate the daily points, closed with the current on-chain read;
 * - otherwise: `fair(t) = fair_now * exp(-r * (now - t) / 365 d)` with r the trailing 30 day growth of JitoSOL; every point is an estimate.
 * @param {{ exact: [number, number][] | null, rateNow: number, now: number, jito: FairModel | null }} p
 * @returns {FairModel}
 */
export function buildFairModel({ exact, rateNow, now, jito }) {
	if (exact?.length) {
		const pts = exact.filter((p) => p[0] < now);
		pts.push([now, rateNow]);
		return { kind: 'exact', estimated: false, now, rateNow, rateAt: (t) => interp(pts, t) };
	}
	if (!jito) throw new Error('back-projection needs the JitoSOL exact history');
	const growth = growthRate(jito.rateAt, now);
	return { kind: 'estimate', estimated: true, now, rateNow, growth, rateAt: (t) => rateNow * Math.exp((-growth * (now - t)) / YEAR) };
}

export { H };
