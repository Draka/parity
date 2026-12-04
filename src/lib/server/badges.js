// Turns the service's payloads into badge data. English only: a badge lives on someone else's page. Every badge names its reference,
// carries its time, and says "stale" (with the age) when the reading is old or comes from the saved snapshot.
import { levelBp } from '#lib/charts/zones.js';
import { pairBasis } from '#lib/peg/api.js';

export const BADGE_CACHE = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
export const BADGE_CACHE_SHORT = 'public, max-age=30, s-maxage=60, stale-while-revalidate=300';
export const SVG_HEADERS = { 'content-type': 'image/svg+xml; charset=utf-8', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'access-control-allow-origin': '*' };

/** The reference after the gap, short: "vs fair value", "vs USDT, pair". @param {string} symbol @param {string} kind */
export function vsOf(symbol, kind) {
	if (symbol === 'USDC') return 'vs USDT, pair';
	if (symbol === 'USDT') return 'vs USDC, pair';
	return { fair: 'vs fair value', par: 'vs USDC', relative: 'pair', fx: 'vs EUR', btc: 'vs BTC' }[/** @type {'fair'} */ (kind)] ?? '';
}

/** @param {number} hours */
const dur = (hours) => {
	const mins = Math.round(hours * 60);
	if (mins >= 48 * 60) return `${Math.round(hours / 24)} days`;
	return mins >= 60 ? `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} m` : ''}` : `${mins} m`;
};
const when = (/** @type {number} */ t) => {
	const d = new Date(t * 1000);
	return `${d.getUTCDate()} ${d.toLocaleString('en', { month: 'short', timeZone: 'UTC' })} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
};

/**
 * @param {any} asset an entry of the (served, re-aged) assets payload, or an asset payload, which has the same fields
 * @param {any[]} events events of the events payload @param {number} asOf @param {number} days
 * @param {[number, number, (number | null)?][]} [spark] overrides the 30-day sparkline (chart badges over longer ranges)
 * @param {{ snapshot?: boolean }} [o] the payload came from the saved snapshot
 * @returns {import('#lib/badge.js').BadgeData}
 */
export function badgeData(asset, events, asOf, days, spark, { snapshot = false } = {}) {
	const live = asset.live;
	const stale = !live || !!asset.stale || snapshot;
	const open = events.find((e) => e.symbol === asset.symbol && e.ongoing);
	const basis = !!live && pairBasis(asset);
	/** @type {import('#lib/badge.js').BadgeData['state']} */
	const state = stale ? 'stale' : open ? 'event' : basis ? 'basis' : levelBp(live.gap_bp);
	const vs = vsOf(asset.symbol, asset.reference?.kind);
	const gap = live ? live.gap_bp / 100 : null;
	const word = { par: 'at par', drift: 'drifting', strain: 'strained', break: 'broken', event: 'in an event', stale: 'stale', basis: 'at the usual pair basis' }[state];
	const ref = asset.reference?.kind === 'fair' ? 'its on-chain fair value' : asset.reference?.unit;
	const age = live ? dur(live.age_hours) : 'no data';
	const est = asset.fair?.estimated ? '; fair-value history estimated' : '';
	const reading = gap === null ? `${asset.symbol}: no reading` : `${asset.symbol} is ${Math.abs(gap).toFixed(2)}% ${gap < 0 ? 'below' : 'above'} ${ref} (${word}${state === 'stale' ? `, ${age} old${snapshot ? ', saved snapshot' : ''}` : ''}), as of ${when(live.read_at ?? live.t)}${est}`;
	const own = events.filter((e) => e.symbol === asset.symbol);
	return {
		symbol: asset.symbol,
		vs,
		gap,
		state,
		spark: spark ?? asset.spark ?? [],
		events: own.map((e) => ({ start: e.start, end: e.end })),
		note: state === 'stale' ? (live ? `Stale: ${snapshot ? 'saved snapshot, ' : ''}last close ${age} ago` : 'No reading') : open ? `Event open for ${open.hours} h` : `As of ${when(live.read_at ?? live.t)}`,
		stale: age,
		title: reading,
		days,
		T: asset.threshold_bp ?? null,
		estimated: !!asset.fair?.estimated
	};
}
