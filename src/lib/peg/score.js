// Hours at par. One sentence: "the share of measured hours in the window in which the gap to what the asset is redeemable for
// was under 0.10 % (the Par zone, as displayed), with the 95th-percentile absolute gap beside it as the tie-break."
// A measured hour is an hour with a pool consensus. Assets whose consensus covers under 30 % of the window are not ranked
// (docs/DATA.md 3.4), and USDC and USDT are not ranked at all: on chain they are one relative pair, not two pegs.
import { atPar, median, percentile, round, stdev } from './math.js';

export const MIN_RANK_COVERAGE = 0.3;
/** Assets never ranked on their own: the USDC/USDT pair (docs/DATA.md 1.4). */
export const UNRANKED = ['USDC', 'USDT'];

/**
 * @typedef {object} Score
 * @property {number} days
 * @property {number} hours measured hours (hours with a consensus) in the window
 * @property {number} coverage measured hours / hours in the window
 * @property {number | null} at_par_pct 0-100, one decimal, rounded DOWN (99.96 is 99.9, never 100): share of measured hours at par
 * @property {number | null} p95_abs_gap_bp 95th percentile of |gap|, the tie-break
 * @property {number | null} max_abs_gap_bp
 * @property {number | null} median_gap_bp the structural basis versus the reference
 * @property {number | null} stdev_gap_bp
 */

/** One decimal, rounded down, so a share under 100 % never shows as 100. @param {number} x */
const floor1 = (x) => Math.floor(x * 10 + 1e-9) / 10;

/**
 * @param {{ t: number, g: number }[]} hours consensus hours, ascending
 * @param {{ days: number, endHour: number }} o endHour = start of the current hour (the open hour never counts)
 * @returns {Score}
 */
export function atParScore(hours, { days, endHour }) {
	const from = endHour - days * 86400;
	const inWin = hours.filter((h) => h.t >= from && h.t < endHour);
	const abs = inWin.map((h) => Math.abs(h.g));
	const n = inWin.length;
	return {
		days,
		hours: n,
		coverage: round(n / (days * 24), 3),
		at_par_pct: n ? floor1((100 * inWin.filter((h) => atPar(h.g)).length) / n) : null,
		p95_abs_gap_bp: n ? round(percentile(abs, 0.95), 1) : null,
		max_abs_gap_bp: n ? round(Math.max(...abs), 1) : null,
		median_gap_bp: n ? round(median(inWin.map((h) => h.g)), 1) : null,
		stdev_gap_bp: n > 1 ? round(stdev(inWin.map((h) => h.g)), 1) : null
	};
}

/**
 * Ranks assets by the 30-day share of hours at par (higher first, ties by the lower 30-day p95 |gap|), skipping low coverage and the
 * USDC/USDT pair. @param {{ symbol: string, s30: Score }[]} items @returns {Map<string, number | null>}
 */
export function rankAtPar(items) {
	const ok = items.filter((i) => !UNRANKED.includes(i.symbol) && i.s30.at_par_pct !== null && i.s30.coverage >= MIN_RANK_COVERAGE);
	ok.sort((a, b) => /** @type {number} */ (b.s30.at_par_pct) - /** @type {number} */ (a.s30.at_par_pct) || (a.s30.p95_abs_gap_bp ?? 0) - (b.s30.p95_abs_gap_bp ?? 0));
	/** @type {Map<string, number | null>} */
	const out = new Map(items.map((i) => [i.symbol, null]));
	ok.forEach((i, k) => out.set(i.symbol, k + 1));
	return out;
}
