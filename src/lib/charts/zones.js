// The zoned scale: one scale for every gap chart, never auto-fitted. Zone edges in percent of |gap|; each zone gets a fixed
// share of the half-axis (Par 34 %, Drift 30 %, Strain 22 %, Break 14 %), linear inside a zone, clamped at 6 %.
import { shownAbsBp } from '#lib/peg/math.js';

export const EDGES = [0, 0.1, 0.5, 2, 6];
export const SHARE = [0, 0.34, 0.64, 0.86, 1];
/** @typedef {'par' | 'drift' | 'strain' | 'break'} Zone */
/** @type {Zone[]} */
export const ZONES = ['par', 'drift', 'strain', 'break'];

/**
 * Zone of a gap in percent, decided on the value as displayed (two decimals, whole bp): "−0.10%" is Drift, never Par, so the edge
 * printed on screen is literally the edge of the zone. The hours-at-par score uses the same test. @param {number} pct @returns {Zone}
 */
export function level(pct) {
	const a = shownAbsBp(pct * 100);
	return a < 10 ? 'par' : a < 50 ? 'drift' : a < 200 ? 'strain' : 'break';
}

/** Zone of a gap in basis points. @param {number} bp */
export const levelBp = (bp) => level(bp / 100);

/** Zoned offset from par in units of the half-axis (0..1), signed. @param {number} pct */
export function z(pct) {
	const a = Math.min(Math.abs(pct), EDGES[4]);
	let i = 0;
	while (i < 3 && a > EDGES[i + 1]) i++;
	const f = SHARE[i] + ((a - EDGES[i]) / (EDGES[i + 1] - EDGES[i])) * (SHARE[i + 1] - SHARE[i]);
	return Math.sign(pct) * f;
}

/**
 * A position function for a vertical or horizontal half-axis: zoned or linear. Linear covers +-`span` percent.
 * @param {'zoned' | 'linear'} scale @param {number} span half-range in percent for the linear scale
 * @returns {(pct: number) => number} offset in units of the half-axis, clamped to -1..1
 */
export function scaleFn(scale, span = 1) {
	if (scale === 'zoned') return z;
	return (pct) => Math.max(-1, Math.min(1, pct / span));
}

/** Path of a polyline, breaking at holes (null points). @param {([number, number] | null)[]} pts */
export function linePath(pts) {
	let d = '';
	let pen = false;
	for (const p of pts) {
		if (!p) {
			pen = false;
			continue;
		}
		d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
		pen = true;
	}
	return d;
}
