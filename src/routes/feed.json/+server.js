// GET /feed.json: the event feed as JSON Feed 1.1.
import { feedJson } from '#lib/peg/feed.js';
import { service } from '#lib/server/app.js';
import { CACHE, CACHE_STALE, failed } from '#lib/server/respond.js';

export const config = { maxDuration: 60 };

export async function GET({ url }) {
	try {
		const events = await service.events();
		const body = feedJson(events, url.origin);
		return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/feed+json; charset=utf-8', 'cache-control': events.stale ? CACHE_STALE : CACHE } });
	} catch (e) {
		return failed(e);
	}
}
