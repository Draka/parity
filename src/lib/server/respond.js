// Shared response helpers: CDN caching headers and the one error shape.
import { json } from '@sveltejs/kit';

/** The Vercel CDN keeps a fresh copy 5 minutes and may serve it stale for 10 more while it refreshes in the background. */
export const CACHE = 'public, max-age=30, s-maxage=300, stale-while-revalidate=600';
/** A stale (snapshot) answer is cached briefly so the CDN retries the live source soon. */
export const CACHE_STALE = 'public, max-age=10, s-maxage=30, stale-while-revalidate=60';

/** @param {{ stale?: boolean }} body @param {Record<string, string>} [extra] */
export function ok(body, extra = {}) {
	return json(body, { headers: { 'cache-control': body.stale ? CACHE_STALE : CACHE, ...extra } });
}

/** @param {unknown} e */
export function failed(e) {
	return json({ error: 'upstream_failed', detail: e instanceof Error ? e.message : String(e) }, { status: 502, headers: { 'cache-control': 'no-store' } });
}
