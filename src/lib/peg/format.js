// How basis points are written. One place, so every surface agrees: an explicit sign, U+2212 for minus, one decimal.

/** The real minus sign (U+2212), not a hyphen */
export const MINUS = '−';

/**
 * Signed basis points: "+8.6", "−2.1", "0.0". Values that round to zero carry no sign.
 * @param {number | null | undefined} bp @param {number} [digits]
 */
export function formatBp(bp, digits = 1) {
	if (bp === null || bp === undefined || !Number.isFinite(bp)) return '—';
	const fixed = Math.abs(bp).toFixed(digits);
	if (Number(fixed) === 0) return (0).toFixed(digits);
	return (bp < 0 ? MINUS : '+') + fixed;
}

/** "+8.6 bp" */
export const formatBpUnit = (/** @type {number | null | undefined} */ bp, digits = 1) => `${formatBp(bp, digits)} bp`;

/** Unsigned magnitude "8.6" (for sentences that already say above/below) */
export const formatAbsBp = (/** @type {number} */ bp, digits = 1) => Math.abs(bp).toFixed(digits);
