// GET /feed.json: the event feed as JSON Feed 1.1.
import { feedJson } from '#lib/peg/feed.js';
import { service } from '#lib/server/app.js';
import { CACHE, failed } from '#lib/server/respond.js';

export const config = { maxDuration: 60 };

export async function GET({ url }) {
	try {
		const body = feedJson(await service.events(), url.origin);
		return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/feed+json; charset=utf-8', 'cache-control': CACHE } });
	} catch (e) {
		return failed(e);
	}
}
