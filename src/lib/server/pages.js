// Shared by the page loaders: the meta every page reports to the layout (data source, staleness, snapshot time).
import { error } from '@sveltejs/kit';

/** @param {{ source?: string, stale?: boolean, snapshot_at?: number, as_of?: number, error_cause?: string, degraded?: string[] }} p */
export const metaOf = (p) => ({ source: p.source ?? 'live', stale: !!p.stale, snapshot_at: p.snapshot_at ?? null, as_of: p.as_of ?? null, cause: p.error_cause ?? null, degraded: p.degraded ?? [] });

/** Runs a service call and turns a failure into a page error that names the cause. @template T @param {() => Promise<T>} f */
export async function guarded(f) {
	try {
		return await f();
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'upstream failed');
	}
}
