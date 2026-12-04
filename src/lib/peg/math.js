// Small numeric helpers shared by the engine. No dependencies, no DOM.

/** Seconds in an hour / day */
export const H = 3600;
export const DAY = 86400;

/**
 * Median. Even-sized input gives the mean of the two middle values; empty input gives NaN.
 * @param {number[]} a
 */
export function median(a) {
	const s = [...a].sort((x, y) => x - y);
	if (!s.length) return NaN;
	return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/**
 * Percentile by the nearest-rank-below rule used in the phase 0 analysis: sorted[floor(p * (n - 1))].
 * @param {number[]} a @param {number} p 0..1
 */
export function percentile(a, p) {
	if (!a.length) return NaN;
	const s = [...a].sort((x, y) => x - y);
	return s[Math.floor(p * (s.length - 1))];
}

/** @param {number[]} a */
export function mean(a) {
	return a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN;
}

/** @param {number[]} a */
export function stdev(a) {
	if (a.length < 2) return NaN;
	const m = mean(a);
	return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
}

/** @param {number} x @param {number} [digits] */
export function round(x, digits = 1) {
	const k = 10 ** digits;
	return Math.round(x * k) / k;
}

/** Hour start (unix s) containing `t` */
export const hourOf = (/** @type {number} */ t) => Math.floor(t / H) * H;
