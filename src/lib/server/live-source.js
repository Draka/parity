// The live data source: CoinGecko (pools, OHLCV, reference charts), Solana RPC, Jito Kobe and Marinade. Everything is cached with the
// TTLs of docs/DATA.md section 6 and concurrent callers share one in-flight promise, so one request never repeats a call that is
// already running or fresh. No SvelteKit imports: tools/snapshot.mjs uses this file directly.
import { jitoPoints, marinadePoints } from '#lib/peg/fair.js';
import { DAY, H, hourOf } from '#lib/peg/math.js';
import { ASSETS, allPools } from '#lib/peg/registry.js';
import { createCache, createLimiter } from './queue.js';
import { readChain } from './solana.js';

const MIN = 60_000;
export const TTL = { live: 30_000, simple: 60_000, chain: 5 * MIN, recent: 10 * MIN, backfill: 6 * 60 * MIN, history: 24 * 60 * MIN, offchain: 60 * MIN };
const MAX_PAGES = 4;
/** A committed snapshot older than this is no longer worth extending: a delta would need more than one page per pool, so backfill instead */
export const SNAPSHOT_USEFUL_DAYS = 30;
const BATCH = 30;
const KOBE = 'https://kobe.mainnet.jito.network/api/v1/stake_pool_stats';
const MARINADE = 'https://api.marinade.finance/msol/apy';

/** @template T @param {T[]} xs @param {number} n */
const chunk = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/**
 * @param {{ get: import('./client.js').Get, rpcUrl?: string, snapshotBundle?: () => Promise<import('#lib/peg/engine.js').Bundle | null>, fetchFn?: typeof fetch, now?: () => number, cache?: ReturnType<typeof createCache> }} o
 * `now` returns unix seconds
 * @returns {import('./service.js').Source}
 */
export function createLiveSource({ get, rpcUrl, snapshotBundle = async () => null, fetchFn = fetch, now = () => Math.floor(Date.now() / 1000), cache = createCache() }) {
	// Free, non-CoinGecko APIs get their own small limiter
	const freeLimiter = createLimiter({ minGapMs: 0, concurrency: 6 });
	const free = (/** @type {string} */ url, /** @type {RequestInit} */ init, /** @type {number} */ ttl) =>
		cache.get(`${init.method ?? 'GET'} ${url} ${init.body ?? ''}`, ttl, async () => {
			const res = await freeLimiter.run(() => fetchFn(url, init));
			if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
			return res.json();
		});

	/**
	 * Hourly candles of one pool back to `start`: the newest 48 rows (10 min cache), then older pages anchored on a 6-hour grid so their
	 * cache keys stay the same for hours. `before_timestamp` is inclusive, so pages overlap by one candle: dedupe by ts.
	 * @param {import('#lib/peg/registry.js').PoolDef} pool @param {number} start @param {number} t
	 */
	async function poolCandles(pool, start, t) {
		const path = `/onchain/networks/solana/pools/${pool.address}/ohlcv/hour`;
		const q = { aggregate: 1, currency: 'token', token: pool.fetchMint };
		/** @type {Map<number, number[]>} */
		const by = new Map();
		const take = (/** @type {any} */ res) => {
			const list = /** @type {number[][]} */ (res?.data?.attributes?.ohlcv_list ?? []);
			for (const c of list) by.set(c[0], c);
			return list.reduce((m, c) => Math.min(m, c[0]), Infinity);
		};
		const recent = get(path, { ...q, limit: 48 }, { ttl: TTL.recent });
		let before = Math.floor((t - DAY) / (6 * H)) * 6 * H;
		take(await recent);
		for (let page = 0; page < MAX_PAGES; page++) {
			const oldest = take(await get(path, { ...q, limit: 1000, before_timestamp: before }, { ttl: TTL.backfill }));
			if (!Number.isFinite(oldest) || oldest <= start) break;
			before = oldest;
		}
		return [...by.values()];
	}

	/** Hourly CoinGecko prices of a coin in two market_chart/range calls (each under 90 days, so the data is hourly). @param {string} id @param {'usd' | 'eur'} vs @param {number} start @param {number} t */
	async function refChart(id, vs, start, t) {
		const grid = 6 * H;
		const from = Math.floor(start / grid) * grid - grid;
		const mid = from + Math.ceil((t - from) / 2 / grid) * grid;
		const to = Math.ceil(t / 600) * 600;
		const one = async (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ ttl) => (await get(`/coins/${id}/market_chart/range`, { vs_currency: vs, from: a, to: b }, { ttl }))?.prices ?? [];
		const [old, recent] = await Promise.all([one(from, mid, TTL.backfill), one(mid, to, TTL.recent)]);
		return /** @type {[number, number][]} */ ([...old, ...recent]);
	}

	/** @param {number} start @param {number} t */
	async function jito(start, t) {
		const body = JSON.stringify({ bucket_type: 'Daily', range_filter: { start: new Date((start - 2 * DAY) * 1000).toISOString(), end: new Date(t * 1000).toISOString() }, sort_by: { field: 'BlockTime', order: 'Asc' } });
		return jitoPoints(await free(KOBE, { method: 'POST', headers: { 'content-type': 'application/json' }, body }, TTL.history));
	}

	/** mSOL price every 3 days (exact points; linear between them is within a fraction of a bp of the daily steps). @param {number} start @param {number} t */
	async function marinade(start, t) {
		const span = Math.ceil((t - start) / DAY) + 2;
		const ns = [];
		for (let n = 1; n <= span; n += 3) ns.push(n);
		const rows = await Promise.all(ns.map(async (n) => ({ n, ...(await free(`${MARINADE}/${n}d`, {}, TTL.history)) })));
		return marinadePoints(rows.filter((r) => r.start_time));
	}


	/**
	 * Delta of one pool on top of the snapshot: ONE call for the hours since `from` (newest first, limit = hours + 2). Its rows replace the snapshot's.
	 * @param {import('#lib/peg/registry.js').PoolDef} pool @param {number[][]} old @param {number} from @param {number} start @param {number} t
	 */
	async function poolDelta(pool, old, from, start, t) {
		const limit = Math.min(1000, Math.ceil((t - from) / H) + 2);
		const res = await get(`/onchain/networks/solana/pools/${pool.address}/ohlcv/hour`, { aggregate: 1, currency: 'token', token: pool.fetchMint, limit }, { ttl: TTL.recent });
		/** @type {Map<number, number[]>} */
		const by = new Map(old.filter((c) => c[0] >= start && c[0] < from).map((c) => [c[0], c]));
		for (const c of /** @type {number[][]} */ (res?.data?.attributes?.ohlcv_list ?? [])) by.set(c[0], c);
		return [...by.values()];
	}

	/** One range call for the hours since `from`, merged onto the snapshot's points. @param {string} id @param {'usd' | 'eur'} vs @param {[number, number][]} old @param {number} from @param {number} t */
	async function refDelta(id, vs, old, from, t) {
		const fresh = (await get(`/coins/${id}/market_chart/range`, { vs_currency: vs, from: from - 2 * H, to: Math.ceil(t / 600) * 600 }, { ttl: TTL.recent }))?.prices ?? [];
		const cut = (from - 2 * H) * 1000;
		return /** @type {[number, number][]} */ ([...old.filter((p) => p[0] < cut), ...fresh]);
	}

	/** Hourly USD price of USDC or USDT: the snapshot plus a short chart (3 days or more is hourly). @param {string} id @param {[number, number][]} old @param {number} from @param {number} t */
	async function offchainDelta(id, old, from, t) {
		const days = Math.max(3, Math.ceil((t - from) / DAY) + 1);
		const fresh = (await get(`/coins/${id}/market_chart`, { vs_currency: 'usd', days }, { ttl: TTL.offchain }))?.prices ?? [];
		const cut = fresh[0]?.[0] ?? Infinity;
		return /** @type {[number, number][]} */ ([...old.filter((p) => p[0] < cut), ...fresh]);
	}

	return {
		name: 'live',
		async loadBundle(symbols, { days, warmupDays }) {
			const t = now();
			const start = hourOf(t) - (days + warmupDays) * DAY;
			const as = ASSETS.filter((a) => symbols.includes(a.symbol));
			const classes = new Set(as.map((a) => a.cls));
			const pools = [...new Map(as.flatMap((a) => a.pools).map((p) => [p.address, p])).values()];
			const needs = {
				btcUsd: classes.has('btc-wrapper') || classes.has('eur-stable'),
				btcEur: classes.has('eur-stable'),
				solUsd: classes.has('lst') || as.some((a) => a.pools.some((p) => p.partner === 'SOL'))
			};
			const lst = classes.has('lst');
			const both = symbols.includes('USDC') || symbols.includes('USDT');

			// Fresh committed snapshot: keep its history, fetch only the hours after it (one call per pool and reference)
			const snap = await snapshotBundle().catch(() => null);
			if (snap && t >= snap.now && t - snap.now <= SNAPSHOT_USEFUL_DAYS * DAY) {
				const from = hourOf(snap.now) - 2 * H;
				const [candles, btcUsd, btcEur, solUsd, jitoPts, marinadePts, chain, usdc, usdt] = await Promise.all([
					Promise.all(pools.map(async (p) => /** @type {const} */ ([p.address, await poolDelta(p, snap.pools[p.address] ?? [], from, start, t)]))),
					needs.btcUsd ? refDelta('bitcoin', 'usd', snap.refs?.btcUsd ?? [], from, t) : [],
					needs.btcEur ? refDelta('bitcoin', 'eur', snap.refs?.btcEur ?? [], from, t) : [],
					needs.solUsd ? refDelta('solana', 'usd', snap.refs?.solUsd ?? [], from, t) : [],
					lst ? jito(start, t) : null,
					lst ? marinade(start, t) : null,
					lst ? cache.get('chain', TTL.chain, () => readChain(rpcUrl, fetchFn)) : null,
					both ? offchainDelta('usd-coin', snap.offchainUsd?.usdc ?? [], from, t) : null,
					both ? offchainDelta('tether', snap.offchainUsd?.usdt ?? [], from, t) : null
				]);
				return {
					now: t,
					pools: Object.fromEntries(candles),
					refs: { btcUsd, btcEur, solUsd },
					...(jitoPts ? { jito: jitoPts, marinade: marinadePts ?? undefined } : {}),
					...(chain ? { chain } : {}),
					...(usdc && usdt ? { offchainUsd: { usdc, usdt } } : {})
				};
			}
			const [candles, btcUsd, btcEur, solUsd, jitoPts, marinadePts, chain, usdc, usdt] = await Promise.all([
				Promise.all(pools.map(async (p) => /** @type {const} */ ([p.address, await poolCandles(p, start, t)]))),
				needs.btcUsd ? refChart('bitcoin', 'usd', start, t) : [],
				needs.btcEur ? refChart('bitcoin', 'eur', start, t) : [],
				needs.solUsd ? refChart('solana', 'usd', start, t) : [],
				lst ? jito(start, t) : null,
				lst ? marinade(start, t) : null,
				lst ? cache.get('chain', TTL.chain, () => readChain(rpcUrl, fetchFn)) : null,
				both ? get('/coins/usd-coin/market_chart', { vs_currency: 'usd', days: 90 }, { ttl: TTL.offchain }).then((r) => r?.prices) : null,
				both ? get('/coins/tether/market_chart', { vs_currency: 'usd', days: 90 }, { ttl: TTL.offchain }).then((r) => r?.prices) : null
			]);
			return {
				now: t,
				pools: Object.fromEntries(candles),
				refs: { btcUsd, btcEur, solUsd },
				...(jitoPts ? { jito: jitoPts, marinade: marinadePts ?? undefined } : {}),
				...(chain ? { chain } : {}),
				...(usdc && usdt ? { offchainUsd: { usdc, usdt } } : {})
			};
		},
		async loadLive() {
			const addrs = allPools().map((p) => p.address);
			const [multi, simple, chain] = await Promise.all([
				Promise.all(chunk(addrs, BATCH).map((c) => get(`/onchain/networks/solana/pools/multi/${c.join(',')}`, {}, { ttl: TTL.live }))),
				get('/simple/price', { ids: 'usd-coin,tether,euro-coin', vs_currencies: 'usd,eur' }, { ttl: TTL.simple }),
				cache.get('chain', TTL.chain, () => readChain(rpcUrl, fetchFn))
			]);
			return { poolsMulti: { data: multi.flatMap((m) => m?.data ?? []) }, simplePrice: simple, supply: chain.supply };
		}
	};
}
