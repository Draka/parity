// GET /feed.xml: the event feed as Atom.
import { feedAtom } from '#lib/peg/feed.js';
import { service } from '#lib/server/app.js';
import { CACHE, CACHE_STALE, failed } from '#lib/server/respond.js';

export const config = { maxDuration: 60 };

export async function GET({ url }) {
	try {
		const events = await service.events();
		return new Response(feedAtom(events, url.origin), { headers: { 'content-type': 'application/atom+xml; charset=utf-8', 'cache-control': events.stale ? CACHE_STALE : CACHE } });
	} catch (e) {
		return failed(e);
	}
}
