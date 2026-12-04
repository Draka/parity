// GET /chart/<symbol>.svg?days=30&theme=light|dark: the 560 x 220 chart badge.
import { badgeSvg } from '#lib/badge.js';
import { BADGE_CACHE, BADGE_CACHE_SHORT, SVG_HEADERS, badgeData } from '#lib/server/badges.js';
import { service } from '#lib/server/app.js';
import { assetBySymbol } from '#lib/peg/registry.js';
import { symbolOf } from '#lib/view.js';

export const config = { maxDuration: 60 };

export async function GET({ params, url }) {
	const symbol = symbolOf(params.symbol ?? '');
	const theme = url.searchParams.get('theme') === 'dark' ? 'dark' : 'light';
	const asked = Number(url.searchParams.get('days') ?? 30);
	const days = [7, 30, 90].includes(asked) ? asked : 30;
	if (!symbol) return new Response('Unknown asset', { status: 404, headers: { 'content-type': 'text/plain', 'cache-control': 'public, max-age=300' } });
	try {
		const [assets, events] = await Promise.all([service.assets(), service.events()]);
		const a = assets.assets.find((/** @type {any} */ x) => x.symbol === symbol);
		// The sparkline in the table covers 30 days; longer ranges come from the asset's hourly series
		let spark;
		if (days > 30) {
			const full = await service.asset(symbol);
			spark = full?.series.map((/** @type {any} */ r) => [r.t, r.gap, r.base]);
		}
		const data = badgeData(a, events.events, assets.as_of, days, spark, { snapshot: !!assets.stale });
		return new Response(badgeSvg('chart', data, theme), { headers: { ...SVG_HEADERS, 'cache-control': assets.stale ? BADGE_CACHE_SHORT : BADGE_CACHE } });
	} catch {
		const data = badgeData({ symbol, reference: { kind: assetBySymbol(symbol)?.refKind ?? 'par', unit: assetBySymbol(symbol)?.ref ?? '' }, live: null, spark: [] }, [], 0, days);
		return new Response(badgeSvg('chart', data, theme), { headers: { ...SVG_HEADERS, 'cache-control': BADGE_CACHE_SHORT } });
	}
}
