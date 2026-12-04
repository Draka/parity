// Server layer: client retry and key handling, cache sharing, live source paging and call counts, API shapes, snapshot fallback, feeds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventTitle } from '#lib/peg/api.js';
import { feedAtom, feedJson } from '#lib/peg/feed.js';
import { DAY, H } from '#lib/peg/math.js';
import { ASSETS, allPools } from '#lib/peg/registry.js';
import { CgError, createGet } from '#lib/server/client.js';
import { compactBundle, expandBundle } from '#lib/server/bundle-snapshot.js';
import { computeAll } from '#lib/peg/engine.js';
import { createLiveSource } from '#lib/server/live-source.js';
import { createCache, createLimiter } from '#lib/server/queue.js';
import { createService } from '#lib/server/service.js';
import { createFixtureSource, fixtureBundle, fixtureLive } from './helpers/fixture-source.js';

const KEY = 'test-key-1234567890';
const noSleep = () => Promise.resolve();

test('client: key goes in the header only, 429 is retried with backoff, 404 is null, errors never contain the key', async () => {
	/** @type {{ url: string, headers: any }[]} */
	const seen = [];
	let n = 0;
	const fetchFn = /** @type {typeof fetch} */ (async (url, init) => {
		seen.push({ url: String(url), headers: init?.headers });
		n++;
		if (n <= 2) return new Response('slow down', { status: 429 });
		return new Response(JSON.stringify({ ok: true }), { status: 200 });
	});
	const get = createGet({ key: KEY, fetchFn, sleep: noSleep });
	assert.deepEqual(await get('/simple/price', { ids: 'a' }), { ok: true });
	assert.equal(get.stats.network, 3);
	assert.ok(seen.every((s) => !s.url.includes(KEY) && s.headers['x-cg-pro-api-key'] === KEY));
	const notFound = createGet({ key: KEY, fetchFn: async () => new Response('', { status: 404 }), sleep: noSleep });
	assert.equal(await notFound('/x'), null);
	const broken = createGet({ key: KEY, fetchFn: async () => new Response(KEY, { status: 500 }), sleep: noSleep, retries: 1 });
	await assert.rejects(broken('/x'), (e) => e instanceof CgError && e.status === 500 && !e.message.includes(KEY));
	const keyless = createGet({ key: '', fetchFn, sleep: noSleep });
	await assert.rejects(keyless('/x'), (e) => e instanceof CgError && e.status === 401);
});

test('client: concurrent identical calls share one request, failures are not cached', async () => {
	let n = 0;
	const get = createGet({ key: KEY, fetchFn: async () => (n++, new Response('{"a":1}')), sleep: noSleep });
	await Promise.all([get('/a', { x: 1 }), get('/a', { x: 1 }), get('/a', { x: 1 })]);
	assert.equal(n, 1);
	let fail = true;
	const flaky = createGet({ key: KEY, fetchFn: async () => (fail ? new Response('', { status: 400 }) : new Response('{}')), sleep: noSleep });
	await assert.rejects(flaky('/b'));
	fail = false;
	assert.deepEqual(await flaky('/b'), {});
});

test('queue: concurrency cap and TTL cache expiry', async () => {
	const limiter = createLimiter({ minGapMs: 0, concurrency: 2 });
	let active = 0;
	let peak = 0;
	await Promise.all(Array.from({ length: 6 }, () => limiter.run(async () => (active++, (peak = Math.max(peak, active)), await new Promise((r) => setTimeout(r, 5)), active--))));
	assert.equal(peak, 2);
	let t = 0;
	const cache = createCache({ now: () => t });
	let loads = 0;
	const load = async () => ++loads;
	await cache.get('k', 100, load);
	await cache.get('k', 100, load);
	t = 101;
	await cache.get('k', 100, load);
	assert.equal(loads, 2);
});

/** A fake CoinGecko serving the fixtures, honouring limit and the inclusive before_timestamp. */
function fakeGet() {
	const bundle = fixtureBundle();
	const live = fixtureLive();
	/** @type {string[]} */
	const calls = [];
	const cache = createCache();
	/** @type {import('#lib/server/client.js').Get} */
	const get = (path, query = {}, { ttl = 60_000 } = {}) => {
		const key = path + JSON.stringify(query);
		return cache.get(key, ttl, async () => {
			calls.push(path + ' ' + JSON.stringify(query));
			const pool = path.match(/pools\/([A-Za-z0-9]+)\/ohlcv\/hour/)?.[1];
			if (pool) {
				assert.equal(query.currency, 'token');
				assert.ok(query.token, 'token=<mint> is always sent');
				const all = bundle.pools[pool].filter((c) => query.before_timestamp === undefined || c[0] <= Number(query.before_timestamp)).sort((a, b) => b[0] - a[0]);
				return { data: { attributes: { ohlcv_list: all.slice(0, Number(query.limit)) } } };
			}
			if (path.includes('pools/multi')) return { data: live.poolsMulti.data };
			if (path.includes('/market_chart/range')) {
				const id = path.split('/')[2];
				const all = id === 'bitcoin' ? (query.vs_currency === 'eur' ? bundle.refs.btcEur : bundle.refs.btcUsd) : bundle.refs.solUsd;
				return { prices: all.filter((p) => p[0] / 1000 >= Number(query.from) && p[0] / 1000 <= Number(query.to)) };
			}
			if (path.includes('/market_chart')) return { prices: path.includes('tether') ? bundle.offchainUsd.usdt : bundle.offchainUsd.usdc };
			if (path.includes('simple/price')) return live.simplePrice;
			throw new Error('unexpected ' + path);
		});
	};
	return { get, calls, bundle };
}

/** fetch for the free APIs and RPC, serving the fixtures */
function fakeFetch() {
	const bundle = fixtureBundle();
	/** @type {string[]} */
	const calls = [];
	const fetchFn = /** @type {typeof fetch} */ (async (url, init) => {
		const u = String(url);
		calls.push(u);
		if (u.includes('kobe')) {
			const tvl = bundle.jito.map(([t, r]) => ({ date: new Date(t * 1000).toISOString(), data: r * 1e18 }));
			return new Response(JSON.stringify({ tvl, supply: tvl.map(() => ({ data: 1e9 })) }));
		}
		if (u.includes('marinade')) {
			const n = Number(u.match(/apy\/(\d+)d/)?.[1]);
			const end = bundle.now;
			const price = (/** @type {number} */ t) => bundle.marinade.reduce((best, p) => (Math.abs(p[0] - t) < Math.abs(best[0] - t) ? p : best))[1];
			return new Response(JSON.stringify({ start_time: new Date((end - n * DAY) * 1000).toISOString(), start_price: price(end - n * DAY), end_time: new Date((end - (n - 1) * DAY) * 1000).toISOString(), end_price: price(end - (n - 1) * DAY) }));
		}
		const body = JSON.parse(String(init?.body));
		if (body.method === 'getMultipleAccounts') return new Response(JSON.stringify({ result: { context: { slot: 1 }, value: Object.values(bundle.chain.accounts).map((d) => ({ data: [d, 'base64'] })) } }));
		if (body.method === 'getTokenSupply') {
			const sym = Object.entries((await import('#lib/peg/registry.js')).MINTS).find(([, m]) => m === body.params[0])?.[0];
			return new Response(JSON.stringify({ result: { value: bundle.chain.supply[/** @type {string} */ (sym)] } }));
		}
		throw new Error('unexpected ' + u);
	});
	return { fetchFn, calls };
}

test('live source: one asset costs a handful of calls; a repeat is free; concurrent callers share the in-flight calls', async () => {
	const { get, calls } = fakeGet();
	const { fetchFn } = fakeFetch();
	const source = createLiveSource({ get, fetchFn, now: () => fixtureBundle().now });
	const opts = { days: 90, warmupDays: 7 };
	const [a, b] = await Promise.all([source.loadBundle(['mSOL'], opts), source.loadBundle(['mSOL'], opts)]);
	const pools = ASSETS.find((x) => x.symbol === 'mSOL').pools.length;
	// per pool: 1 recent page + 3 history pages at most; plus 2 range chunks for SOL/USD
	assert.ok(calls.length <= pools * 4 + 2, `${calls.length} CoinGecko calls`);
	assert.deepEqual(Object.keys(a.pools).length, pools);
	const n = calls.length;
	await source.loadBundle(['mSOL'], opts);
	assert.equal(calls.length, n, 'a repeat inside the TTL costs nothing');
	assert.deepEqual(a.pools, b.pools);
	// Candles are deduped by ts across the inclusive before_timestamp overlap and reach back far enough for 90 d + warm-up
	for (const list of Object.values(a.pools)) {
		const ts = list.map((c) => c[0]);
		assert.equal(new Set(ts).size, ts.length);
		assert.ok(Math.min(...ts) <= a.now - 97 * DAY + 3 * DAY);
	}
	// The USDC/USDT trio is fetched once for both assets
	const both = await createLiveSource({ get: fakeGet().get, fetchFn }).loadBundle(['USDC', 'USDT'], opts);
	assert.equal(Object.keys(both.pools).length, 3);
	assert.ok(both.offchainUsd);
});

test('a cold full backfill stays near the budget of about 95 CoinGecko calls', async () => {
	const { get, calls } = fakeGet();
	const { fetchFn } = fakeFetch();
	const source = createLiveSource({ get, fetchFn, now: () => fixtureBundle().now });
	await source.loadBundle(ASSETS.map((a) => a.symbol), { days: 90, warmupDays: 7 });
	assert.equal(allPools().length, 27);
	console.log("cold backfill CoinGecko calls:", calls.length);
	assert.ok(calls.length <= 27 * 4 + 6 + 2, `${calls.length} calls`);
});

test('cold start with a fresh committed snapshot costs 32 CoinGecko calls (27 pools, 3 references, 2 off-chain) instead of 111, and gives the same events', async () => {
	const full = fixtureBundle();
	// The snapshot was taken 6 hours before "now": its candles and references stop there
	const cut = full.now - 6 * H;
	const old = {
		...full,
		now: cut,
		pools: Object.fromEntries(Object.entries(full.pools).map(([a, l]) => [a, l.filter((c) => c[0] + H <= cut)])),
		refs: Object.fromEntries(Object.entries(full.refs).map(([k, l]) => [k, l.filter((p) => p[0] / 1000 <= cut)])),
		offchainUsd: { usdc: full.offchainUsd.usdc.filter((p) => p[0] / 1000 <= cut), usdt: full.offchainUsd.usdt.filter((p) => p[0] / 1000 <= cut) }
	};
	const snap = expandBundle(JSON.parse(JSON.stringify(compactBundle(old))));
	const { get, calls } = fakeGet();
	const { fetchFn } = fakeFetch();
	const source = createLiveSource({ get, fetchFn, now: () => full.now, snapshotBundle: async () => snap });
	const symbols = ASSETS.map((a) => a.symbol);
	const b = await source.loadBundle(symbols, { days: 90, warmupDays: 7 });
	const cg = calls.length;
	console.log('cold start with a fresh snapshot, CoinGecko calls:', cg);
	// 27 pools + 3 references + 2 off-chain charts. The full backfill is 111.
	assert.ok(cg <= 27 + 3 + 2, `${cg} calls`);
	assert.ok(cg < 111 / 3);
	// A single asset (the asset page) is far cheaper
	const one = fakeGet();
	await createLiveSource({ get: one.get, fetchFn, now: () => full.now, snapshotBundle: async () => snap }).loadBundle(['JitoSOL'], { days: 90, warmupDays: 7 });
	assert.ok(one.calls.length <= 3 + 1, `${one.calls.length} calls for one asset`);
	// Same answer as the full data
	const backfill = await createLiveSource({ get: fakeGet().get, fetchFn, now: () => full.now }).loadBundle(symbols, { days: 90, warmupDays: 7 });
	const a = computeAll(backfill, { days: 90, warmupDays: 7 });
	const c = computeAll(b, { days: 90, warmupDays: 7 });
	assert.deepEqual(c.events.map((e) => e.id), a.events.map((e) => e.id));
	for (const s of symbols) assert.equal(c.assets[s].live?.gap_bp, a.assets[s].live?.gap_bp, s);
	// An old snapshot is not extended: it backfills
	const stale = fakeGet();
	await createLiveSource({ get: stale.get, fetchFn, now: () => full.now + 40 * DAY, snapshotBundle: async () => snap }).loadBundle(['mSOL'], { days: 90, warmupDays: 7 }).catch(() => {});
	assert.ok(stale.calls.some((x) => x.includes('before_timestamp')));
});

/** @param {any} svc */
async function shapes(svc) {
	const assets = await svc.assets();
	const events = await svc.events();
	const msol = await svc.asset('mSOL');
	return { assets, events, msol };
}

test('API shapes: /api/assets, /api/asset/[symbol], /api/events', async () => {
	const svc = createService({ source: createFixtureSource(), now: () => 1_796_400_000 });
	const { assets, events, msol } = await shapes(svc);
	for (const p of [assets, events, msol]) {
		assert.equal(p.stale, false);
		assert.equal(p.source, 'fixtures');
		assert.equal(typeof p.generated_at, 'number');
		assert.equal(typeof p.as_of, 'number');
		assert.equal(p.rule.version, 'v1');
		assert.match(p.rule.calibration, /not validated/);
		assert.match(p.attribution, /CoinGecko/);
	}
	assert.equal(assets.assets.length, 12);
	assert.deepEqual(assets.assets.map((a) => a.symbol), ASSETS.map((a) => a.symbol));
	for (const a of assets.assets) {
		for (const k of ['symbol', 'name', 'mint', 'class', 'reference', 'threshold_bp', 'min_hours', 'state', 'live', 'anchor', 'scores', 'fair', 'supply', 'volume_h24_usd', 'pools', 'open_event', 'last_event', 'events_90d', 'notes']) assert.ok(k in a, `${a.symbol}.${k}`);
		assert.ok(['normal', 'watch', 'event', 'unknown'].includes(a.state));
		assert.equal(typeof a.live.gap_bp, 'number');
		assert.ok('d30' in a.scores && 'd90' in a.scores && 'rank' in a.scores);
		for (const k of ['score', 'p95_abs_dev_bp', 'coverage', 'median_gap_bp']) assert.ok(k in a.scores.d90);
		assert.ok(a.pools.length >= 1 && a.pools.every((p) => p.address && p.dex));
		assert.ok(a.notes.includes('calibrated_not_validated'));
	}
	const usdc = assets.assets.find((a) => a.symbol === 'USDC');
	assert.equal(usdc.reference.kind, 'relative');
	assert.equal(usdc.anchor.source, 'coingecko-offchain');
	assert.equal(assets.pair.relative, true);
	assert.ok(assets.pair.anchor.usdc_usd);
	assert.ok(Array.isArray(assets.common_mode));
	assert.equal(assets.assets.find((a) => a.symbol === 'EURC').anchor.unit, 'EUR');
	assert.equal(assets.assets.find((a) => a.symbol === 'bSOL').fair.estimated, true);

	assert.equal(msol.symbol, 'mSOL');
	assert.equal(msol.window.days, 90);
	assert.ok(msol.series.length > 1000 && msol.series.length <= 2160);
	assert.deepEqual(Object.keys(msol.series[0]).sort(), ['base', 'dev', 'estimated', 'fair', 'flagged', 'gap', 'pools', 't', 'usd'].sort());
	assert.ok(msol.series.every((p) => p.t >= msol.window.from && p.t < msol.window.to));
	assert.equal(msol.series[0].estimated, false);
	assert.ok(msol.notes.length >= 3 && msol.notes.every((n) => n.code && n.text && n.severity));
	assert.equal(await svc.asset('NOPE'), null);

	assert.equal(events.window_days, 90);
	assert.equal(events.count, events.events.length);
	assert.deepEqual(events.events.map((e) => e.id), ['EURC-1793415600', 'USDe-1793318400', 'JupSOL-1793296800', 'mSOL-1791842400']);
	for (const e of events.events) {
		for (const k of ['id', 'symbol', 'start', 'end', 'direction', 'severity', 'threshold_bp', 'peak_bp', 'peak_t', 'gap_at_peak_bp', 'baseline_bp', 'hours', 'span_hours', 'usd_volume', 'max_pools', 'confidence', 'pools', 'ongoing', 'episode', 'annotations']) assert.ok(k in e, `${e.id}.${k}`);
		assert.ok(e.pools.length >= 1 && e.pools.every((p) => p.address && p.dex));
	}
	// Events are the same in the asset response and the global list
	assert.deepEqual(msol.events.map((e) => e.id), events.events.filter((e) => e.symbol === 'mSOL').map((e) => e.id));
});

test('only the requested asset and its dependencies are fetched (USDe needs PYUSD)', async () => {
	/** @type {string[][]} */
	const asked = [];
	const inner = createFixtureSource();
	const svc = createService({ source: { ...inner, loadBundle: (s, o) => (asked.push(s), inner.loadBundle(s, o)) } });
	await svc.asset('USDe');
	await svc.asset('USDe');
	await svc.asset('cbBTC');
	assert.deepEqual(asked, [['PYUSD', 'USDe'], ['cbBTC']]);
});

test('fallback: when the source fails or is too slow the snapshot answers, flagged stale with its timestamp', async () => {
	const snap = { assets: { generated_at: 1000, assets: [], stale: false, source: 'live' }, 'asset-mSOL': { generated_at: 1000, symbol: 'mSOL' } };
	const snapshot = async (/** @type {string} */ n) => snap[n] ?? null;
	const failing = createService({ source: { name: 'live', loadBundle: async () => Promise.reject(new Error('CoinGecko responded 500')), loadLive: async () => ({}) }, snapshot });
	const a = await failing.assets();
	assert.equal(a.stale, true);
	assert.equal(a.snapshot_at, 1000);
	assert.equal(a.source, 'snapshot');
	assert.match(a.error, /500/);
	assert.equal((await failing.asset('mSOL')).stale, true);
	await assert.rejects(failing.events(), /500/, 'no snapshot file for events: the error surfaces');
	const slow = createService({ source: { name: 'live', loadBundle: () => new Promise(() => {}), loadLive: async () => ({}) }, snapshot, deadlineMs: 20 });
	assert.equal((await slow.assets()).stale, true);
	const keyless = createService({ source: null, snapshot });
	assert.equal((await keyless.assets()).stale, true);
});

test('feeds: JSON Feed 1.1 and Atom with stable ids', async () => {
	const svc = createService({ source: createFixtureSource() });
	const events = await svc.events();
	const j = feedJson(events, 'https://parity.test');
	assert.equal(j.version, 'https://jsonfeed.org/version/1.1');
	assert.equal(j.items.length, 4);
	assert.equal(j.items[0].id, 'parity:EURC-1793415600');
	assert.equal(j.items[0].url, 'https://parity.test/asset/EURC');
	assert.match(j.items[0].title, /^EURC traded 43\.7 bp below its EUR reference for 9 h$/);
	const x = feedAtom(events, 'https://parity.test');
	assert.match(x, /^<\?xml/);
	assert.equal((x.match(/<entry>/g) ?? []).length, 4);
	assert.match(x, /<id>parity:EURC-1793415600<\/id>/);
	assert.match(eventTitle({ symbol: 'mSOL', direction: 'above', peak_bp: 19.5, hours: 2 }), /mSOL traded 19\.5 bp above its fair rate for 2 h/);
	assert.equal(H, 3600);
});
