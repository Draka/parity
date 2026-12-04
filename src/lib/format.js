// Locale-aware formatting of gaps, times, durations and money. Gaps are percent with two decimals and a real minus (U+2212);
// basis points come second ("pb" in Spanish). Times are UTC and say so.
import { getLocale } from '#lib/paraglide/runtime.js';

const MINUS = '−';

/** @param {number} bp */
export const toPct = (bp) => bp / 100;

/**
 * "−0.14%" / "−0,14 %" from a percent value. Rounded first to the shown digits, half away from zero, in decimal steps (not binary),
 * so the printed value and the zone it is in always agree (see zones.js). @param {number | null | undefined} pct
 */
export function gap(pct, digits = 2) {
	if (pct === null || pct === undefined || !Number.isFinite(pct)) return '—';
	const k = 10 ** digits;
	const v = (Math.sign(pct) * Math.round(Math.abs(pct) * k + 1e-9)) / k;
	const nf = new Intl.NumberFormat(getLocale(), { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: 'exceptZero' });
	return nf.format(v / 100).replace('-', MINUS);
}

/** Gap from basis points. @param {number | null | undefined} bp */
export const gapBp = (bp, digits = 2) => gap(bp === null || bp === undefined ? bp : bp / 100, digits);

/** "−14 bp" / "−14 pb". @param {number | null | undefined} bp */
export function bp(bp, digits = 0) {
	if (bp === null || bp === undefined || !Number.isFinite(bp)) return '—';
	const nf = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: 'exceptZero' });
	return `${nf.format(bp).replace('-', MINUS)} ${getLocale() === 'es' ? 'pb' : 'bp'}`;
}

/** Plain percent magnitude "0.54%", rounded like `gap`. @param {number} pct */
export const absPct = (pct, digits = 2) => new Intl.NumberFormat(getLocale(), { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Math.round(Math.abs(pct) * 10 ** digits + 1e-9) / 10 ** digits / 100);

/** @param {number} n @param {number} [digits] */
export const num = (n, digits = 0) => new Intl.NumberFormat(getLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

/** "$3.8M" @param {number | null | undefined} usd */
export function usd(usd) {
	if (usd === null || usd === undefined || !Number.isFinite(usd)) return '—';
	if (usd < 1000) return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(usd);
	const digits = usd >= 1e8 || (usd >= 1e5 && usd < 1e6) ? 0 : 1;
	return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: digits }).format(usd);
}

/** Price with the precision of its unit: stables 4 decimals, BTC whole dollars, USD 2 decimals, SOL ratios 5. @param {number | null | undefined} v @param {number} digits */
export const fixed = (v, digits) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : new Intl.NumberFormat(getLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v));

/** @param {number} v */
export const dollars = (v, digits = v >= 1000 ? 0 : 2) => new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);

/** "Price in its reference unit": "0.9995 USDC", "1.31301 SOL". @param {{ unit: string, in_ref: number } | null | undefined} p */
export function priceInRef(p) {
	if (!p) return '—';
	const digits = p.unit === 'SOL' ? 5 : 4;
	return `${fixed(p.in_ref, digits)} ${p.unit}`;
}

/** @param {number} t unix s @param {Intl.DateTimeFormatOptions} o */
const dt = (t, o) => new Intl.DateTimeFormat(getLocale() === 'en' ? 'en-GB' : getLocale(), { timeZone: 'UTC', hour12: false, ...o }).format(new Date(t * 1000));

/** "14 Nov, 06:00 UTC" @param {number} t */
export const when = (t) => `${dt(t, { day: 'numeric', month: 'short' })}, ${dt(t, { hour: '2-digit', minute: '2-digit' })} UTC`;
/** "14 Nov 06:00" (UTC, compact for tables) @param {number} t */
export const whenShort = (t) => `${dt(t, { day: 'numeric', month: 'short' })} ${dt(t, { hour: '2-digit', minute: '2-digit' })}`;
/** "14 Nov" @param {number} t */
export const day = (t) => dt(t, { day: 'numeric', month: 'short' });
/** "3 Dec 2026" @param {number} t */
export const dayYear = (t) => dt(t, { day: 'numeric', month: 'short', year: 'numeric' });
/** "20:00 UTC" @param {number} t */
export const clock = (t) => `${dt(t, { hour: '2-digit', minute: '2-digit' })} UTC`;
/** "3 Dec, 20:00" @param {number} t */
export const stamp = (t) => `${dt(t, { day: 'numeric', month: 'short' })}, ${dt(t, { hour: '2-digit', minute: '2-digit' })}`;

/** "3 h", "3 h 12 m" ("3 h 12 min" in Spanish) from hours. @param {number} hours */
export function duration(hours) {
	const mins = Math.round(hours * 60);
	const h = Math.floor(mins / 60);
	const m = mins % 60;
	const mu = getLocale() === 'es' ? 'min' : 'm';
	if (!h) return `${m} ${mu}`;
	return m ? `${h} h ${m} ${mu}` : `${h} h`;
}

/** Whole days between two unix seconds. @param {number} from @param {number} to */
export const daysBetween = (from, to) => Math.max(0, Math.floor((to - from) / 86400));

/** "Hp53…QKp" @param {string} a @param {number} [n] */
export const short = (a, n = 4) => (a.length > 2 * n + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a);
