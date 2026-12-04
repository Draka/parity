import { error } from '@sveltejs/kit';
import { symbolOf } from '#lib/view.js';
import { service } from '#lib/server/app.js';
import { guarded, metaOf } from '#lib/server/pages.js';

export const config = { maxDuration: 60 };

export async function load({ params, setHeaders }) {
	const symbol = symbolOf(params.symbol);
	if (!symbol) error(404, 'unknown_asset');
	const asset = await guarded(() => service.asset(symbol));
	if (!asset) error(404, 'unknown_asset');
	setHeaders({ 'cache-control': asset.stale ? 'public, max-age=10, s-maxage=30' : 'public, max-age=30, s-maxage=300, stale-while-revalidate=600' });
	return { asset, meta: metaOf(asset) };
}
