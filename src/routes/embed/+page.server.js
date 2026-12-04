import { badgeSvg } from '#lib/badge.js';
import { badgeData, vsOf } from '#lib/server/badges.js';
import { service } from '#lib/server/app.js';
import { guarded, metaOf } from '#lib/server/pages.js';

export const config = { maxDuration: 60 };

// A sparkline that wanders around par, generated here once, so the state samples need no live data.
/** @param {number} drift @param {number} amp */
function sample(drift, amp) {
	const end = 1_796_346_000;
	return Array.from({ length: 240 }, (_, i) => /** @type {[number, number]} */ ([end - (239 - i) * 3 * 3600, +(drift + amp * Math.sin(i / 7) * Math.cos(i / 19)).toFixed(1)]));
}

export async function load({ setHeaders }) {
	const [assets, events] = await Promise.all([guarded(() => service.assets()), guarded(() => service.events())]);
	setHeaders({ 'cache-control': assets.stale ? 'public, max-age=10, s-maxage=30' : 'public, max-age=30, s-maxage=300, stale-while-revalidate=600' });
	/** @type {import('#lib/badge.js').BadgeData[]} */
	const states = [
		{ symbol: 'PYUSD', vs: vsOf('PYUSD', 'par'), gap: -0.05, state: 'par', spark: sample(-5, 3), events: [], note: '3 Dec 20:00 UTC', stale: '', title: 'PYUSD is 0.05% below USDC (at par)', days: 30 },
		{ symbol: 'JitoSOL', vs: vsOf('JitoSOL', 'fair'), gap: -0.14, state: 'drift', spark: sample(-14, 4), events: [], note: '3 Dec 20:00 UTC', stale: '', title: 'JitoSOL is 0.14% below its on-chain fair value (drifting)', days: 30 },
		{ symbol: 'USDe', vs: vsOf('USDe', 'par'), gap: -0.62, state: 'event', spark: sample(-8, 5), events: [{ start: 1_796_346_000 - 8 * 86400, end: 1_796_346_000 - 8 * 86400 + 4 * 3600 }, { start: 1_796_346_000 - 4 * 3600, end: 1_796_346_000 }], note: 'Event open for 4 h', stale: '', title: 'USDe is 0.62% below USDC (event open)', days: 30 },
		{ symbol: 'bSOL', vs: vsOf('bSOL', 'fair'), gap: -0.08, state: 'stale', spark: sample(-8, 3), events: [], note: 'Stale: last close 3 h 12 m ago', stale: '3 h 12 m', title: 'bSOL was 0.08% below its on-chain fair value, 3 h 12 m ago (stale); fair-value history estimated', days: 30, estimated: true }
	];
	return {
		meta: metaOf(assets),
		symbols: assets.assets.map((/** @type {any} */ a) => a.symbol),
		// The real inline badge width per asset, for the snippet's width/height attributes
		inlineWidth: Object.fromEntries(
			assets.assets.map((/** @type {any} */ a) => [a.symbol, Number(badgeSvg('inline', badgeData(a, events.events, assets.as_of, 30, undefined, { snapshot: !!assets.stale })).match(/width="(\d+)"/)?.[1] ?? 200)])
		),
		states: states.map((b) => ({ id: `${b.symbol}-${b.state}`, state: b.state, symbol: b.symbol, inline: { light: badgeSvg('inline', b, 'light'), dark: badgeSvg('inline', b, 'dark') }, card: { light: badgeSvg('card', b, 'light'), dark: badgeSvg('card', b, 'dark') } }))
	};
}
