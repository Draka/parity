// The server's use cases: the live table, one asset, all events. Data comes from an injected `source` (live, fixtures), results are
// cached 10 minutes per symbol set (concurrent callers share one in-flight computation) and, if the source fails or is too slow,
// the committed snapshot answers, flagged `stale: true` with its timestamp.
import { assetPayload, assetsPayload, eventsPayload } from '#lib/peg/api.js';
import { computeAll } from '#lib/peg/engine.js';
import { SYMBOLS, assetBySymbol, withDeps } from '#lib/peg/registry.js';
import { createCache } from './queue.js';

export const WINDOW = { days: 90, warmupDays: 7 };
const COMPUTE_TTL = 10 * 60_000;

/**
 * @typedef {object} Source
 * @property {string} name
 * @property {(symbols: string[], o: { days: number, warmupDays: number }) => Promise<import('#lib/peg/engine.js').Bundle>} loadBundle
 * @property {() => Promise<import('#lib/peg/api.js').LiveInputs>} loadLive
 */

/** @typedef {(name: string) => Promise<any | null>} SnapshotLoader name = "assets" | "events" | "asset-<SYMBOL>" */

/**
 * @param {{ source: Source | null, snapshot?: SnapshotLoader, now?: () => number, deadlineMs?: number, cache?: ReturnType<typeof createCache> }} o
 */
export function createService({ source, snapshot = async () => null, now = () => Math.floor(Date.now() / 1000), deadlineMs = 45_000, cache = createCache() }) {
	/** @template T @param {Promise<T>} p @returns {Promise<T>} */
	const withDeadline = (p) =>
		new Promise((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error('deadline')), deadlineMs);
			p.then(
				(v) => (clearTimeout(timer), resolve(v)),
				(e) => (clearTimeout(timer), reject(e))
			);
		});

	/** @param {string[]} symbols */
	const compute = (symbols) => {
		const key = 'compute:' + [...symbols].sort().join(',');
		return cache.get(key, COMPUTE_TTL, async () => {
			if (!source) throw new Error('no data source');
			const bundle = await source.loadBundle(symbols, WINDOW);
			return computeAll(bundle, { ...WINDOW, symbols });
		});
	};
	const live = () => cache.get('live', 30_000, async () => (source ? source.loadLive() : {})).catch(() => ({}));

	/** Falls back to the snapshot. @param {string} name @param {unknown} reason */
	async function fallback(name, reason) {
		const snap = await snapshot(name);
		if (!snap) throw reason instanceof Error ? reason : new Error(String(reason));
		return { ...snap, stale: true, source: 'snapshot', snapshot_at: snap.generated_at, error: reason instanceof Error ? reason.message : String(reason) };
	}

	/** @param {string} name @param {() => Promise<any>} build */
	async function serve(name, build) {
		try {
			return await withDeadline(build());
		} catch (e) {
			return fallback(name, e);
		}
	}

	return {
		/** `/api/assets` */
		assets: () =>
			serve('assets', async () => {
				const [result, l] = await Promise.all([compute(SYMBOLS), live()]);
				return assetsPayload(result, l, { generatedAt: now(), source: /** @type {Source} */ (source).name });
			}),
		/** `/api/asset/[symbol]`: null when the symbol is unknown. Only the asset's own pools (and its reference dependencies) are fetched. @param {string} symbol */
		async asset(symbol) {
			if (!assetBySymbol(symbol)) return null;
			return serve(`asset-${symbol}`, async () => {
				const [result, l] = await Promise.all([compute(withDeps(symbol)), live()]);
				return assetPayload(result, symbol, l, { generatedAt: now(), source: /** @type {Source} */ (source).name });
			});
		},
		/** `/api/events` and the feeds */
		events: () =>
			serve('events', async () => {
				const result = await compute(SYMBOLS);
				return eventsPayload(result, { generatedAt: now(), source: /** @type {Source} */ (source).name });
			})
	};
}
