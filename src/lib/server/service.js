// The server's use cases: the live table, one asset, all events. Data comes from an injected `source` (live, fixtures). The engine
// result is cached 10 minutes and shared: the home page, every asset page, the badges and the feeds read the SAME full computation,
// so cross-asset context (rank, LST episodes, the USD-anchor note) is identical everywhere. If the source fails or is too slow, the
// committed snapshot (raw data, src/lib/server/snapshot/bundle.json + live.json) is computed by the same code and served, flagged stale.
// Staleness is decided when a response is served, not when it was computed: every reading is re-aged against the clock.
import { STALE_HOURS, assetPayload, assetsPayload, eventsPayload } from '#lib/peg/api.js';
import { computeAll } from '#lib/peg/engine.js';
import { H, round } from '#lib/peg/math.js';
import { ASSETS, SYMBOLS } from '#lib/peg/registry.js';
import { expandBundle } from './bundle-snapshot.js';
import { createCache } from './queue.js';

export const WINDOW = { days: 90, warmupDays: 7 };
const COMPUTE_TTL = 10 * 60_000;

/**
 * @typedef {object} Source
 * @property {string} name
 * @property {(symbols: string[], o: { days: number, warmupDays: number }) => Promise<import('#lib/peg/engine.js').Bundle>} loadBundle
 * @property {() => Promise<import('#lib/peg/api.js').LiveInputs>} loadLive
 */

/** @typedef {(name: 'bundle' | 'live') => Promise<any | null>} SnapshotLoader the committed raw snapshot: compact bundle and live inputs */

/** Why the live data did not arrive, for the stale banner. @param {unknown} e */
export function causeOf(e) {
	const msg = e instanceof Error ? e.message : String(e);
	if (/deadline/.test(msg)) return 'timeout';
	if (/no data source/.test(msg)) return 'no_source';
	if (/CoinGecko/.test(msg)) return 'coingecko';
	if (/Solana RPC/.test(msg)) return 'rpc';
	return 'other';
}

/**
 * Re-ages a payload at `t` (unix s): each reading's age is measured from its hour's close (or from the fetch, for the open hour),
 * and an asset whose reading is older than STALE_HOURS (or any reading in a snapshot answer) is `state: 'stale'`. A snapshot answer
 * also carries its own age.
 * Pure: returns new objects, never touches the cached engine result. @param {any} body @param {number} t
 */
export function reage(body, t) {
	/** @param {any} a */
	const fix = (a) => {
		const live = a.live ? { ...a.live, age_hours: round(Math.max(0, t - a.live.read_at) / H, 2) } : null;
		// Served from the saved snapshot: every reading is stale, whatever its age
		const stale = !!live && (!!body.stale || live.age_hours > STALE_HOURS);
		return { ...a, live, stale, state: stale ? 'stale' : a.state };
	};
	const out = { ...body, served_at: t, age_hours: body.stale && body.snapshot_at ? round((t - body.snapshot_at) / H, 1) : null };
	if (Array.isArray(body.assets)) out.assets = body.assets.map(fix);
	if ('live' in body) return { ...out, ...fix(body) };
	return out;
}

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

	/** The full computation, shared by every page and endpoint. */
	const compute = () =>
		cache.get('compute:all', COMPUTE_TTL, async () => {
			if (!source) throw new Error('no data source');
			const bundle = await source.loadBundle(SYMBOLS, WINDOW);
			return computeAll(bundle, { ...WINDOW, symbols: SYMBOLS });
		});
	const live = () => cache.get('live', 30_000, async () => (source ? source.loadLive() : { degraded: ['live'] })).catch(() => ({ degraded: ['live'] }));
	/** The committed snapshot, computed once by the same engine. */
	const fromSnapshot = () =>
		cache.get('snapshot', 24 * 3600_000, async () => {
			const compact = await snapshot('bundle');
			if (!compact) return null;
			return { result: computeAll(expandBundle(compact), { ...WINDOW, symbols: SYMBOLS }), live: (await snapshot('live')) ?? {} };
		});

	/** @param {any} result @param {any} l */
	const degradedOf = (result, l) => [...new Set([...(result.degraded ?? []), ...(l.degraded ?? [])])];

	/**
	 * @param {(result: any, l: any, meta: { generatedAt: number, source: string }) => any} build
	 */
	async function serve(build) {
		let body;
		try {
			body = await withDeadline(
				(async () => {
					const [result, l] = await Promise.all([compute(), live()]);
					return { ...build(result, l, { generatedAt: now(), source: /** @type {Source} */ (source).name }), degraded: degradedOf(result, l) };
				})()
			);
		} catch (e) {
			const snap = await fromSnapshot().catch(() => null);
			if (!snap) throw e instanceof Error ? e : new Error(String(e));
			const b = build(snap.result, snap.live, { generatedAt: snap.result.asOf, source: 'snapshot' });
			if (b === null) return null;
			body = { ...b, stale: true, source: 'snapshot', snapshot_at: snap.result.asOf, error: e instanceof Error ? e.message : String(e), error_cause: causeOf(e), degraded: [] };
		}
		return body === null ? null : reage(body, now());
	}

	return {
		/** `/api/assets` */
		assets: () => serve((result, l, meta) => assetsPayload(result, l, meta)),
		/** `/api/asset/[symbol]` (any case): null when the symbol is unknown. Reads the shared full computation. @param {string} symbol */
		async asset(symbol) {
			const sym = ASSETS.find((a) => a.symbol.toLowerCase() === String(symbol).toLowerCase())?.symbol;
			if (!sym) return null;
			return serve((result, l, meta) => assetPayload(result, sym, l, meta));
		},
		/** `/api/events` and the feeds */
		events: () => serve((result, _l, meta) => eventsPayload(result, meta))
	};
}
