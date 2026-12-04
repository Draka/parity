import { service } from '#lib/server/app.js';
import { guarded, metaOf } from '#lib/server/pages.js';

export const config = { maxDuration: 60 };

export async function load({ setHeaders }) {
	const [assets, events] = await guarded(() => Promise.all([service.assets(), service.events()]));
	setHeaders({ 'cache-control': assets.stale ? 'public, max-age=10, s-maxage=30' : 'public, max-age=30, s-maxage=300, stale-while-revalidate=600' });
	return { assets, events, meta: metaOf(assets) };
}
