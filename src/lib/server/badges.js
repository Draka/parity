// Turns the service's payloads into badge data. English only: a badge lives on someone else's page.
import { levelBp } from '#lib/charts/zones.js';
import { STALE_HOURS } from '#lib/view.js';

export const BADGE_CACHE = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
export const BADGE_CACHE_SHORT = 'public, max-age=30, s-maxage=60, stale-while-revalidate=300';
export const SVG_HEADERS = { 'content-type': 'image/svg+xml; charset=utf-8', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'access-control-allow-origin': '*' };

const VS = { fair: 'vs fair value', par: 'vs USDC', relative: 'pair', fx: 'vs EUR', btc: 'vs BTC' };

/** @param {number} hours */
const dur = (hours) => {
	const mins = Math.round(hours * 60);
	return mins >= 60 ? `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} m` : ''}` : `${mins} m`;
};
const when = (/** @type {number} */ t) => {
	const d = new Date(t * 1000);
	return `${d.getUTCDate()} ${d.toLocaleString('en', { month: 'short', timeZone: 'UTC' })} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
};

/**
 * @param {any} asset an entry of the assets payload (or an asset payload, which has the same fields)
 * @param {any[]} events events of the events payload @param {number} asOf @param {number} days
 * @param {[number, number][]} [spark] overrides the 30-day sparkline (chart badges over longer ranges)
 * @returns {import('#lib/badge.js').BadgeData}
 */
export function badgeData(asset, events, asOf, days, spark) {
	const live = asset.live;
	const stale = !live || live.age_hours > STALE_HOURS;
	const open = events.find((e) => e.symbol === asset.symbol && e.ongoing);
	/** @type {import('#lib/badge.js').BadgeData['state']} */
	const state = stale ? 'stale' : open || asset.state === 'event' ? 'event' : levelBp(live.gap_bp);
	const vs = asset.symbol === 'USDC' ? 'vs USDT (pair)' : asset.symbol === 'USDT' ? 'vs USDC (pair)' : VS[/** @type {'fair'} */ (asset.reference.kind)];
	const gap = live ? live.gap_bp / 100 : null;
	const word = { par: 'at par', drift: 'drifting', strain: 'strained', break: 'broken', event: 'in an event', stale: 'stale' }[state];
	const ref = asset.reference.kind === 'fair' ? 'its on-chain fair value' : asset.reference.unit;
	const reading = gap === null ? `${asset.symbol}: no reading` : `${asset.symbol} is ${Math.abs(gap).toFixed(2)}% ${gap < 0 ? 'below' : 'above'} ${ref} (${word}${state === 'stale' ? `, ${dur(live.age_hours)} old` : ''}), ${when(live.t)}`;
	const own = events.filter((e) => e.symbol === asset.symbol);
	return {
		symbol: asset.symbol,
		vs,
		gap,
		state,
		spark: spark ?? asset.spark ?? [],
		events: own.map((e) => ({ start: e.start, end: e.end })),
		note: state === 'stale' ? `No new close for ${dur(live?.age_hours ?? 0)}` : open ? `Event open for ${open.hours} h` : live ? `${when(live.t)}` : 'No reading',
		stale: live ? dur(live.age_hours) : 'no data',
		title: reading,
		days,
		estimated: !!asset.fair?.estimated
	};
}
