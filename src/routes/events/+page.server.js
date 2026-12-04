import { service } from '#lib/server/app.js';
import { guarded, metaOf } from '#lib/server/pages.js';

export const config = { maxDuration: 60 };

export async function load({ setHeaders }) {
	const events = await guarded(() => service.events());
	setHeaders({ 'cache-control': events.stale ? 'public, max-age=10, s-maxage=30' : 'public, max-age=30, s-maxage=300, stale-while-revalidate=600' });
	return { events, meta: metaOf(events) };
}
