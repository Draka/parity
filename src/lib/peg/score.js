// Stability score. One sentence: "the percentage of hours in the window in which the pool consensus sat within the asset's own
// alert threshold T of its own trailing 7-day baseline, with the 95th-percentile absolute deviation shown beside it."
// Assets whose consensus covers under 30% of the hours are not ranked (docs/DATA.md 3.4).
import { mean, median, percentile, round, stdev } from './math.js';

export const MIN_RANK_COVERAGE = 0.3;

/**
 * @typedef {object} Score
 * @property {number} days
 * @property {number} hours hours with a consensus and a baseline
 * @property {number} coverage hours with a consensus / hours in the window
 * @property {number | null} score 0-100: share of hours within T of the baseline
 * @property {number | null} p95_abs_dev_bp
 * @property {number | null} max_abs_dev_bp
 * @property {number | null} median_gap_bp the structural basis versus the reference
 * @property {number | null} stdev_gap_bp
 */

/**
 * @param {{ t: number, g: number, dev: number | null }[]} hours consensus hours, ascending
 * @param {{ T: number, days: number, endHour: number }} o endHour = start of the current hour
 * @returns {Score}
 */
export function stabilityScore(hours, { T, days, endHour }) {
	const from = endHour - days * 86400;
	const inWin = hours.filter((h) => h.t >= from && h.t < endHour);
	const withDev = inWin.filter((h) => h.dev !== null);
	const abs = withDev.map((h) => Math.abs(/** @type {number} */ (h.dev)));
	const coverage = inWin.length / (days * 24);
	return {
		days,
		hours: withDev.length,
		coverage: round(coverage, 3),
		score: withDev.length ? round((100 * abs.filter((a) => a < T).length) / withDev.length, 1) : null,
		p95_abs_dev_bp: abs.length ? round(percentile(abs, 0.95), 1) : null,
		max_abs_dev_bp: abs.length ? round(Math.max(...abs), 1) : null,
		median_gap_bp: inWin.length ? round(median(inWin.map((h) => h.g)), 1) : null,
		stdev_gap_bp: inWin.length > 1 ? round(stdev(inWin.map((h) => h.g)), 1) : null
	};
}

/**
 * Ranks assets by the 90-day score (higher first, ties by lower p95), skipping low coverage.
 * @param {{ symbol: string, s90: Score }[]} items @returns {Map<string, number | null>}
 */
export function rankStability(items) {
	const ok = items.filter((i) => i.s90.score !== null && i.s90.coverage >= MIN_RANK_COVERAGE);
	ok.sort((a, b) => /** @type {number} */ (b.s90.score) - /** @type {number} */ (a.s90.score) || (a.s90.p95_abs_dev_bp ?? 0) - (b.s90.p95_abs_dev_bp ?? 0));
	/** @type {Map<string, number | null>} */
	const out = new Map(items.map((i) => [i.symbol, null]));
	ok.forEach((i, k) => out.set(i.symbol, k + 1));
	return out;
}

export { mean };
