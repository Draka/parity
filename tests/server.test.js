// Server layer: client retry and key handling, cache sharing, live source paging and call counts, API shapes, snapshot fallback, feeds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventTitle } from '#lib/peg/api.js';
import { badgeSvg, gapText } from '#lib/badge.js';
import { levelBp } from '#lib/charts/zones.js';
import { badgeData } from '#lib/server/badges.js';
import { feedAtom, feedJson } from '#lib/peg/feed.js';
import { DAY, H, atPar } from '#lib/peg/math.js';
import { ASSETS, allPools } from '#lib/peg/registry.js';
import { CgError, createGet } from '#lib/server/client.js';
import { compactBundle, expandBundle } from '#lib/server/bundle-snapshot.js';
import { computeAll } from '#lib/peg/engine.js';
import { createLiveSource } from '#lib/server/live-source.js';
import { createCache, createLimiter } from '#lib/server/queue.js';
import { createService, reage } from '#lib/server/service.js';
import { FIXTURE_NOW, createFixtureSource, fixtureBundle, fixtureLive } from './helpers/fixture-source.js';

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
	const svc = createService({ source: createFixtureSource(), now: () => FIXTURE_NOW });
	const { assets, events, msol } = await shapes(svc);
	for (const p of [assets, events, msol]) {
		assert.equal(p.stale, false);
		assert.equal(p.source, 'fixtures');
		assert.equal(typeof p.generated_at, 'number');
		assert.equal(typeof p.as_of, 'number');
		assert.equal(p.served_at, FIXTURE_NOW);
		assert.equal(p.rule.version, 'v1');
		assert.match(p.rule.calibration, /not validated/);
		assert.match(p.rule.score, /at par/);
		assert.match(p.attribution, /CoinGecko/);
		assert.deepEqual(p.degraded, []);
	}
	assert.equal(assets.assets.length, 12);
	assert.deepEqual(assets.assets.map((a) => a.symbol), ASSETS.map((a) => a.symbol));
	for (const a of assets.assets) {
		for (const k of ['symbol', 'name', 'mint', 'class', 'reference', 'threshold_bp', 'min_hours', 'state', 'stale', 'live', 'anchor', 'scores', 'fair', 'supply', 'liquidity_usd', 'market_value_usd', 'unknown', 'volume_h24_usd', 'pools', 'open_event', 'last_event', 'last_confident_event', 'events_90d', 'notes', 'spark']) assert.ok(k in a, `${a.symbol}.${k}`);
		assert.ok(['normal', 'watch', 'event', 'unknown', 'stale'].includes(a.state));
		assert.equal(a.stale, false, `${a.symbol} is fresh at the fixture clock`);
		assert.equal(typeof a.live.gap_bp, 'number');
		assert.equal(typeof a.live.read_at, 'number');
		assert.ok(a.live.pools <= a.live.pools_listed);
		assert.ok('d30' in a.scores && 'd90' in a.scores && 'rank' in a.scores && 'estimated' in a.scores);
		for (const k of ['at_par_pct', 'p95_abs_gap_bp', 'coverage', 'median_gap_bp']) assert.ok(k in a.scores.d30 && k in a.scores.d90);
		assert.ok(a.pools.length >= 1 && a.pools.every((p) => p.address && p.dex));
		assert.ok(a.notes.includes('calibrated_not_validated'));
		// Unknown is never zero: a null figure carries its reason
		for (const k of /** @type {const} */ (['liquidity', 'supply', 'market_value'])) {
			const v = k === 'liquidity' ? a.liquidity_usd : k === 'supply' ? a.supply : a.market_value_usd;
			assert.equal(v === null, a.unknown[k] !== null, `${a.symbol} ${k}: ${v} / ${a.unknown[k]}`);
		}
		if (a.last_event) assert.equal(a.last_event.hours, events.events.find((e) => e.id === a.last_event.id).hours, 'last event shows counted hours');
	}
	// The dollar stables have no USD value on chain: market value is unknown, with that reason, never $0
	assert.equal(assets.assets.find((a) => a.symbol === 'PYUSD').unknown.market_value, 'no_usd_reference');
	const usdc = assets.assets.find((a) => a.symbol === 'USDC');
	assert.equal(usdc.reference.kind, 'relative');
	assert.equal(usdc.anchor.source, 'coingecko-offchain');
	assert.equal(usdc.scores.rank, null);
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
	assert.ok(Array.isArray(msol.common_mode));
	assert.equal(await svc.asset('NOPE'), null);
	assert.equal((await svc.asset('msol')).symbol, 'mSOL', 'any case');

	// Cross-asset context is the same on the asset page as on the home page: rank, scores, events and their annotations
	for (const sym of ASSETS.map((a) => a.symbol)) {
		const one = await svc.asset(sym);
		const row = assets.assets.find((a) => a.symbol === sym);
		assert.deepEqual(one.scores, row.scores, `${sym} scores`);
		assert.equal(one.state, row.state);
		assert.deepEqual(one.events.map((e) => [e.id, e.annotations]), events.events.filter((e) => e.symbol === sym).map((e) => [e.id, e.annotations]));
	}

	assert.equal(events.window_days, 90);
	assert.equal(events.count, events.events.length);
	assert.deepEqual(events.events.map((e) => e.id), ['EURC-1793415600', 'USDe-1793318400', 'JupSOL-1793296800', 'mSOL-1791842400']);
	for (const e of events.events) {
		for (const k of ['id', 'symbol', 'start', 'end', 'direction', 'severity', 'threshold_bp', 'peak_bp', 'peak_t', 'gap_at_peak_bp', 'baseline_bp', 'hours', 'span_hours', 'usd_volume', 'max_pools', 'confidence', 'pools', 'agreeing_pools', 'ongoing', 'estimated', 'episode', 'annotations', 'title']) assert.ok(k in e, `${e.id}.${k}`);
		assert.ok(e.pools.length >= 1 && e.pools.every((p) => p.address && p.dex));
		assert.ok(e.agreeing_pools >= 1 && e.agreeing_pools <= e.pools.length, 'agreeing in one hour, at most the pools that ever agreed');
		assert.ok(['minor', 'depeg', 'major'].includes(e.severity));
	}
	assert.deepEqual(events.events.map((e) => e.estimated), [false, false, true, false]);
	// Events are the same in the asset response and the global list
	assert.deepEqual(msol.events.map((e) => e.id), events.events.filter((e) => e.symbol === 'mSOL').map((e) => e.id));
});

test('every endpoint reads one shared full computation: the source is asked for all 12 assets once', async () => {
	/** @type {string[][]} */
	const asked = [];
	const inner = createFixtureSource();
	const svc = createService({ source: { ...inner, loadBundle: (s, o) => (asked.push(s), inner.loadBundle(s, o)) }, now: () => FIXTURE_NOW });
	await svc.asset('USDe');
	await svc.asset('USDe');
	await svc.asset('cbBTC');
	await svc.assets();
	await svc.events();
	assert.deepEqual(asked, [ASSETS.map((a) => a.symbol)]);
});

test('staleness is decided when the answer is served, measured from the close of the hour', () => {
	const body = { stale: false, assets: [{ symbol: 'X', state: 'normal', live: { t: 0, read_at: 3600, age_hours: 0 } }] };
	// 2 h after the close: still fresh; just past it: stale, whatever the cached payload said
	assert.equal(reage(body, 3600 + 2 * H).assets[0].stale, false);
	const late = reage(body, 3600 + 2 * H + 60).assets[0];
	assert.equal(late.stale, true);
	assert.equal(late.state, 'stale');
	assert.equal(late.live.age_hours, 2.02);
	assert.equal(body.assets[0].live.age_hours, 0, 'the cached payload is not touched');
	// A saved snapshot is stale at any age, and says how old it is
	const snap = reage({ ...body, stale: true, snapshot_at: 3600 }, 3600 + 60);
	assert.equal(snap.assets[0].stale, true);
	assert.equal(snap.age_hours, 0);
	// The engine's reading of a complete hour is dated at its close, not its start
	const r = computeAll(fixtureBundle(), { days: 90 });
	for (const a of Object.values(r.assets)) if (a.live && !a.live.partial) assert.equal(a.live.read_at, a.live.t + H);
});

test('fallback: when the source fails or is too slow the saved snapshot is computed by the same engine and every reading is stale', async () => {
	const files = { bundle: compactBundle(fixtureBundle()), live: fixtureLive() };
	const snapshot = async (/** @type {'bundle' | 'live'} */ n) => files[n] ?? null;
	const failing = createService({ source: { name: 'live', loadBundle: async () => Promise.reject(new Error('CoinGecko responded 500')), loadLive: async () => ({}) }, snapshot, now: () => FIXTURE_NOW + 600 });
	const a = await failing.assets();
	assert.equal(a.stale, true);
	assert.equal(a.source, 'snapshot');
	assert.equal(a.snapshot_at, FIXTURE_NOW);
	assert.equal(a.age_hours, 0.2);
	assert.match(a.error, /500/);
	assert.equal(a.error_cause, 'coingecko');
	assert.ok(a.assets.every((x) => x.stale && x.state === 'stale'), 'every asset of a snapshot answer is stale, even a recent one');
	const m = await failing.asset('mSOL');
	assert.equal(m.stale, true);
	assert.equal(m.state, 'stale');
	const ev = await failing.events();
	assert.equal(ev.stale, true);
	assert.deepEqual(ev.events.map((e) => e.id), ['EURC-1793415600', 'USDe-1793318400', 'JupSOL-1793296800', 'mSOL-1791842400'], 'same events as live');
	const slow = createService({ source: { name: 'live', loadBundle: () => new Promise(() => {}), loadLive: async () => ({}) }, snapshot, deadlineMs: 20 });
	const s = await slow.assets();
	assert.equal(s.stale, true);
	assert.equal(s.error_cause, 'timeout');
	const keyless = createService({ source: null, snapshot });
	assert.equal((await keyless.assets()).error_cause, 'no_source');
	const none = createService({ source: null });
	await assert.rejects(none.assets(), /no data source/, 'no snapshot either: the error surfaces');
});

test('a failed free source degrades only what depends on it: no RPC means no LST reading and no supply, the rest is fine', () => {
	const b = fixtureBundle();
	const r = computeAll({ ...b, chain: null, degraded: ['rpc'] }, { days: 90 });
	for (const s of ['JitoSOL', 'mSOL', 'bSOL', 'JupSOL', 'INF']) {
		assert.equal(r.assets[s].live, null, s);
		assert.equal(r.assets[s].state, 'unknown');
		assert.ok(r.assets[s].notes.some((n) => n.code === 'fair_unavailable'), `${s} says why`);
	}
	for (const s of ['USDC', 'PYUSD', 'EURC', 'cbBTC']) assert.equal(typeof r.assets[s].live.gap_bp, 'number', s);
	assert.deepEqual(r.degraded, ['rpc']);
	// Without the Jito history JitoSOL falls back to an estimate and says so; the others are unchanged in kind
	const noJito = computeAll({ ...b, jito: null }, { days: 90 });
	assert.equal(noJito.assets.JitoSOL.fair.estimated, true);
	assert.equal(noJito.assets.JitoSOL.fair.degraded, 'history_source_failed');
	assert.equal(noJito.assets.mSOL.fair.estimated, false);
});

test('a single flagged open hour is "watch", never an event', async () => {
	const b = fixtureBundle();
	const endHour = Math.floor(b.now / H) * H;
	const pools = { ...b.pools };
	for (const p of ASSETS.find((a) => a.symbol === 'PYUSD').pools) pools[p.address] = [...(pools[p.address] ?? []), [endHour, 0.99, 0.99, 0.99, 0.99, 50_000]];
	const r = computeAll({ ...b, pools }, { days: 90 });
	const a = r.assets.PYUSD;
	assert.equal(a.live.partial, true);
	assert.ok(a.live.gap_bp < -50);
	assert.equal(a.state, 'watch');
	assert.ok(!a.events.some((e) => e.ongoing), 'no open event from one hour');
});

test('feeds: JSON Feed 1.1 and Atom with stable ids, links to the event, headlines with the right quantities', async () => {
	const svc = createService({ source: createFixtureSource(), now: () => FIXTURE_NOW });
	const events = await svc.events();
	const j = feedJson(events, 'https://parity.test');
	assert.equal(j.version, 'https://jsonfeed.org/version/1.1');
	assert.equal(j.items.length, 4);
	assert.equal(j.items[0].id, 'parity:EURC-1793415600');
	assert.equal(j.items[0].url, 'https://parity.test/asset/eurc#EURC-1793415600');
	assert.equal(j.items[0].title, 'EURC: Minor event, 9 h. 0.47% below the euro at the peak hour, 0.44% below its 7-day normal (single pool, low confidence)');
	assert.deepEqual(events.events.slice(1).map((e) => e.title), [
		'USDe: Minor event, 6 h. 0.25% below USDC at the peak hour, 0.23% below its 7-day normal',
		'JupSOL: Minor event, 4 h. 0.31% below its estimated fair value at the peak hour, 0.22% below its 7-day normal',
		'mSOL: Minor event, 2 h. At its fair value at the peak hour, 0.20% above its 7-day normal'
	]);
	assert.ok(!JSON.stringify(j).includes('wobble'));
	const x = feedAtom(events, 'https://parity.test');
	assert.match(x, /^<\?xml/);
	assert.equal((x.match(/<entry>/g) ?? []).length, 4);
	assert.match(x, /<id>parity:EURC-1793415600<\/id>/);
	assert.equal(eventTitle({ symbol: 'mSOL', direction: 'above', severity: 'minor', peak_bp: 19.5, gap_at_peak_bp: 0.3, baseline_bp: -19.2, hours: 2, confidence: 'multi_pool' }), 'mSOL: Minor event, 2 h. At its fair value at the peak hour, 0.20% above its 7-day normal');
	// A stale answer says so in the feed
	const files = { bundle: compactBundle(fixtureBundle()), live: fixtureLive() };
	const stale = await createService({ source: null, snapshot: async (/** @type {'bundle' | 'live'} */ n) => files[n] }).events();
	assert.match(feedJson(stale, 'https://parity.test').title, /stale/);
	assert.equal(H, 3600);
});

test('badges name their reference and carry est. and the stale state; the zone is decided on the shown value', async () => {
	const svc = createService({ source: createFixtureSource(), now: () => FIXTURE_NOW });
	const assets = await svc.assets();
	const events = (await svc.events()).events;
	const by = (/** @type {string} */ s) => assets.assets.find((a) => a.symbol === s);
	const usdt = badgeData(by('USDT'), events, assets.as_of, 30);
	assert.match(usdt.vs, /vs USDC/);
	const jito = badgeData(by('JitoSOL'), events, assets.as_of, 30);
	assert.equal(jito.vs, 'vs fair value');
	const bsol = badgeData(by('bSOL'), events, assets.as_of, 30);
	assert.equal(bsol.estimated, true);
	assert.match(bsol.title, /estimated/);
	for (const kind of /** @type {const} */ (['inline', 'card', 'chart'])) {
		const svg = badgeSvg(kind, bsol);
		assert.match(svg, /est\./, `${kind} carries est.`);
		assert.match(svg, /vs fair value/, `${kind} names its reference`);
	}
	assert.equal(badgeData(by('mSOL'), events, assets.as_of, 30, undefined, { snapshot: true }).state, 'stale');
	// -9.9 bp is shown "-0.10%": Drift, not Par, in the zones, the badge text and the score alike
	assert.equal(levelBp(-9.9), 'drift');
	assert.equal(levelBp(-9.4), 'par');
	assert.equal(gapText(-0.099).replace('−', '-'), '-0.10%');
	assert.equal(atPar(-9.9), false);
});
