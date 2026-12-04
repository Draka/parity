// The event rule against the phase 0 reference output (docs/DATA.md 3.3) and its edge cases.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeAll } from '#lib/peg/engine.js';
import { analyze, consensus, nearMisses, severity } from '#lib/peg/rule.js';
import { H } from '#lib/peg/math.js';
import { fixtureBundle, referenceEvents } from './helpers/fixture-source.js';

const T0 = 1_780_000_000 - (1_780_000_000 % H);
/** Rows of pools per hour from gap lists (every pool-hour has $5,000 of volume) @param {number[][]} perHour */
const rows = (perHour, v = 5000) => perHour.map((gs, i) => ({ t: T0 + i * H, items: gs.map((g, k) => ({ id: 'p' + k, dex: 'd', g, v })) }));

test('the rule reproduces the 12 reference event rows (11 distinct events) of DATA.md 3.3', () => {
	const r = computeAll(fixtureBundle(), { days: 185, warmupDays: 0 });
	const ref = referenceEvents().events;
	assert.equal(ref.length, 12);
	assert.equal(r.events.length, 12);
	for (const e of ref) {
		const mine = r.events.find((x) => x.symbol === e.asset && x.start === e.start);
		assert.ok(mine, `${e.asset} ${e.start_iso} missing`);
		assert.equal(mine.end, e.end);
		assert.equal(mine.peak_bp, e.peak_bp);
		assert.equal(mine.qualifying_hours, e.qualifying_hours);
		assert.equal(mine.span_hours, e.span_hours);
		assert.equal(mine.max_pools, e.max_pools);
		assert.equal(mine.confidence, e.confidence);
		assert.equal(mine.direction, e.direction);
		assert.equal(mine.baseline_bp, e.baseline_bp);
		// Volume: USDT is priced from the same pools in USDC units (the mirror), everything else is identical
		assert.ok(Math.abs(mine.usd_volume / e.usd_volume - 1) < 0.001, `${e.asset} volume ${mine.usd_volume} vs ${e.usd_volume}`);
	}
	// 4 of the 11 are one cross-LST episode
	const episode = r.events.filter((e) => e.episode);
	assert.deepEqual(episode.map((e) => e.symbol).sort(), ['INF', 'JupSOL', 'bSOL', 'mSOL']);
	assert.equal(new Set(episode.map((e) => e.episode)).size, 1);
	// The pair event is on both rows and labelled a pair dislocation by the off-chain anchors (neither coin moved 15 bp)
	const pairStart = ref.find((x) => x.asset === 'USDC').start;
	const pair = r.events.filter((e) => e.start === pairStart);
	assert.equal(pair.length, 2);
	// The off-chain fixture covers only the last 90 days, so a June event cannot be attributed: it says so instead of guessing
	for (const e of pair) assert.equal(e.annotations.find((a) => a.code === 'pair_event').attribution, 'unknown');
});

test('with the 7-day warm-up the window still contains every reference event inside it', () => {
	const r = computeAll(fixtureBundle(), { days: 180, warmupDays: 7 });
	const ref = referenceEvents().events.filter((e) => e.start > r.endHour - 180 * 86400 + 86400);
	assert.ok(ref.length >= 10);
	for (const e of ref) assert.ok(r.events.find((x) => x.symbol === e.asset && x.start === e.start), `${e.asset} ${e.start_iso}`);
});

test('consensus: a lone pool needs $1,000; two pools need $250 each; volume only decides eligibility', () => {
	const item = (id, g, v) => ({ id, dex: 'x', g, v });
	const c = consensus([
		{ t: 0, items: [item('a', 5, 900)] }, // lone pool under $1,000: unknown
		{ t: H, items: [item('a', 5, 1000)] }, // lone pool at $1,000: ok
		{ t: 2 * H, items: [item('a', 5, 900), item('b', 9, 300)] }, // both over the $250 floor: ok
		{ t: 3 * H, items: [item('a', 5, 249), item('b', 9, 200)] }, // none eligible
		{ t: 4 * H, items: [item('a', 5, 249), item('b', 9, 800)] } // b alone, under $1,000
	]);
	assert.deepEqual(c.map((x) => x.t), [H, 2 * H]);
	assert.equal(c[1].g, 7); // two pools: their mean
});

test('consensus: closes more than 1,000 bp from the reference are dropped, and the median ignores volume weight', () => {
	const item = (id, g, v) => ({ id, dex: 'x', g, v });
	const [h] = consensus([{ t: 0, items: [item('a', 3, 10_000), item('b', 454_415, 99_999_999), item('c', 1001, 9000), item('d', -4, 500), item('e', 452, 544_000)] }]);
	assert.deepEqual(h.el.map((i) => i.id).sort(), ['a', 'd', 'e']);
	assert.equal(h.g, 3); // median of -4, 3, 452: the pool with most of the volume does not set the price
	assert.equal(consensus([{ t: 0, items: [item('a', NaN, 9000)] }]).length, 0);
});

/** 60 flat hours around `base`, then `shift` bp for `hours` hours, then flat again */
function scenario(base, shift, hours, pools = 2, after = 12) {
	const out = [];
	for (let i = 0; i < 60; i++) out.push(Array(pools).fill(base));
	for (let i = 0; i < hours; i++) out.push(Array(pools).fill(base + shift));
	for (let i = 0; i < after; i++) out.push(Array(pools).fill(base));
	return rows(out);
}

test('an event needs T beyond the baseline, D hours, and min(2, pools) pools on the same side', () => {
	const cfg = { T: 15, D: 2 };
	assert.equal(analyze(scenario(-12, -20, 2), cfg).events.length, 1);
	assert.equal(analyze(scenario(-12, -20, 1), cfg).events.length, 0, 'one hour is under D');
	assert.equal(analyze(scenario(-12, -10, 4), cfg).events.length, 0, 'under T');
	// Only one of two pools beyond T: no qualifying hour
	const r = scenario(0, 0, 0);
	for (let i = 60; i < 64; i++) r[i].items[0].g = -30;
	assert.equal(analyze(r, cfg).events.length, 0);
	// A structural basis (-12 bp) is not an event on its own
	assert.equal(analyze(scenario(-12, 0, 0), cfg).events.length, 0);
});

test('qualifying hours with up to 3 hours between them are one event; 4 or more split it; opposite signs split it', () => {
	const cfg = { T: 15, D: 2 };
	const build = (/** @type {number[]} */ devs) => {
		const out = [];
		for (let i = 0; i < 40; i++) out.push([0, 0]);
		for (const d of devs) out.push([d, d]);
		for (let i = 0; i < 6; i++) out.push([0, 0]);
		return rows(out);
	};
	assert.equal(analyze(build([-30, 0, 0, 0, -30]), cfg).events.length, 1);
	assert.equal(analyze(build([-30, 0, 0, 0, 0, -30]), cfg).events.length, 0);
	assert.equal(analyze(build([-30, 30]), cfg).events.length, 0);
	const [e] = analyze(build([-30, 0, 0, 0, -40]), cfg).events;
	assert.equal(e.qualifying_hours, 2);
	assert.equal(e.span_hours, 5);
	assert.equal(e.peak_bp, -40);
	assert.equal(e.end - e.start, 5 * H);
});

test('the baseline excludes flagged hours: a persistent depeg stays flagged, a persistent basis is absorbed', () => {
	const cfg = { T: 15, D: 2 };
	const out = [];
	for (let i = 0; i < 40; i++) out.push([0, 0]);
	for (let i = 0; i < 120; i++) out.push([-40, -40]); // 5 days of depeg
	const r = analyze(rows(out), cfg);
	assert.equal(r.baselineNow, 0, 'flagged hours never enter the baseline');
	assert.ok(r.hours.slice(40).every((h) => h.flagged), 'still flagged 120 hours later');
	assert.equal(r.events.length, 1);
	assert.equal(r.events[0].qualifying_hours, 120);
	// Known limit of the rule as specified: after 168 h of continuous depeg the old baseline hours age out, fewer than 24 remain and
	// the baseline restarts from the depegged level (see the report: persistent depegs older than 7 days are absorbed)
	const long = analyze(rows([...out, ...Array.from({ length: 200 }, () => [-40, -40])]), cfg);
	assert.ok(long.hours.at(-1).base === -40 || long.hours.at(-1).base === null);
	// A basis of -40 from the start is absorbed: no event
	assert.equal(analyze(rows(Array.from({ length: 200 }, () => [-40, -40])), cfg).events.length, 0);
	// No baseline before 24 hours of history
	assert.equal(analyze(rows(Array.from({ length: 10 }, () => [-40, -40])), cfg).hours[0].base, null);
});

test('the partial current hour never creates an event but is returned for the live view', () => {
	const cfg = { T: 15, D: 2 };
	const rs = scenario(0, -30, 2, 2, 0);
	const r = analyze(rs, cfg, { asOfHour: rs[rs.length - 1].t });
	assert.equal(r.events.length, 0, 'only one complete qualifying hour');
	assert.equal(r.partial?.flagged, true);
});

test('severity: below 2x T minor, 2x to 5x depeg, above 5x (or 100 bp) major', () => {
	assert.equal(severity(-29.9, 15), 'minor');
	assert.equal(severity(-30, 15), 'depeg');
	assert.equal(severity(75, 15), 'depeg');
	assert.equal(severity(-76, 15), 'major');
	assert.equal(severity(101, 50), 'major');
	assert.equal(severity(100, 50), 'depeg');
});

test('near misses: a lone qualifying hour is too_short, a split verdict is pools_disagree, a thin print is below the volume floor; events are unchanged', () => {
	const calm = Array.from({ length: 40 }, () => [0, 0]);
	const perHour = [...calm, [30, 30], ...calm.slice(0, 6), [60, -10], ...calm.slice(0, 6)];
	const rs = rows(perHour);
	// Thin print: one pool far away at $20 in an hour where no pool reached $250
	rs.push({ t: T0 + rs.length * H, items: [{ id: 'p0', dex: 'd', g: 60, v: 20 }] });
	const before = analyze(rs, { T: 15, D: 2 });
	const nm = nearMisses(rs, before, { T: 15, D: 2 });
	assert.deepEqual(before.events, []);
	assert.deepEqual(nm.map((m) => m.reason), ['too_short', 'pools_disagree', 'below_volume_floor']);
	assert.equal(nm[0].needed, 2);
	assert.equal(nm[0].hours, 1);
	assert.equal(nm[1].needed, 2);
	assert.equal(nm[2].needed, 250);
	// Events and hours are exactly what analyze returned before (nearMisses is a pure reading)
	assert.deepEqual(analyze(rs, { T: 15, D: 2 }), before);
});

test('near misses never overlap an event and the engine returns them per asset', () => {
	const r = computeAll(fixtureBundle(), { days: 185, warmupDays: 0 });
	let total = 0;
	for (const a of Object.values(r.assets)) {
		total += a.misses.length;
		for (const m of a.misses) {
			assert.ok(!a.events.some((e) => m.start >= e.start && m.start < e.end), `${a.symbol} ${m.start}`);
			assert.ok(['too_short', 'pools_disagree', 'below_volume_floor', 'alone_below_solo_floor', 'thin_volume'].includes(m.reason));
		}
	}
	assert.ok(total > 0);
});
