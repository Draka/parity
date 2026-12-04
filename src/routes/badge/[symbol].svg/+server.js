// GET /badge/<symbol>.svg?size=inline|card&theme=light|dark: a standalone SVG for other people's pages.
import { badgeSvg } from '#lib/badge.js';
import { BADGE_CACHE, BADGE_CACHE_SHORT, SVG_HEADERS, badgeData } from '#lib/server/badges.js';
import { service } from '#lib/server/app.js';
import { assetBySymbol } from '#lib/peg/registry.js';
import { symbolOf } from '#lib/view.js';

export const config = { maxDuration: 60 };

export async function GET({ params, url }) {
	const symbol = symbolOf(params.symbol ?? '');
	const size = url.searchParams.get('size') === 'card' ? 'card' : 'inline';
	const theme = url.searchParams.get('theme') === 'dark' ? 'dark' : 'light';
	if (!symbol) return new Response('Unknown asset', { status: 404, headers: { 'content-type': 'text/plain', 'cache-control': 'public, max-age=300' } });
	try {
		const [assets, events] = await Promise.all([service.assets(), service.events()]);
		const a = assets.assets.find((/** @type {any} */ x) => x.symbol === symbol);
		const data = badgeData(a, events.events, assets.as_of, 30, undefined, { snapshot: !!assets.stale });
		return new Response(badgeSvg(size, data, theme), { headers: { ...SVG_HEADERS, 'cache-control': assets.stale ? BADGE_CACHE_SHORT : BADGE_CACHE } });
	} catch {
		// An <img> that fails looks broken on someone else's page: answer with a stale-state badge that says so
		const data = badgeData({ symbol, reference: { kind: assetBySymbol(symbol)?.refKind ?? 'par', unit: assetBySymbol(symbol)?.ref ?? '' }, live: null, spark: [] }, [], 0, 30);
		return new Response(badgeSvg(size, data, theme), { headers: { ...SVG_HEADERS, 'cache-control': BADGE_CACHE_SHORT } });
	}
}
