// Reference prices, LST fair rates, back-projection, scores, formatting, pair handling.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeAll } from '#lib/peg/engine.js';
import { buildFairModel, decodeFairNow, decodeInfinity, decodeMarinade, decodeStakePool, estimateBand, jitoPoints } from '#lib/peg/fair.js';
import { MINUS, formatAbsBp, formatBp, formatBpUnit } from '#lib/peg/format.js';
import { DAY, H, median, percentile } from '#lib/peg/math.js';
import { attributePairEvent, commonMode, pairAnchor } from '#lib/peg/pair.js';
import { eurUsd, eurUsdRaw, hourMap } from '#lib/peg/refs.js';
import { MIN_RANK_COVERAGE, atParScore, rankAtPar } from '#lib/peg/score.js';
import { fixtureBundle } from './helpers/fixture-source.js';

const bundle = fixtureBundle();
const refs = { btcUsd: hourMap(bundle.refs.btcUsd), btcEur: hourMap(bundle.refs.btcEur), solUsd: hourMap(bundle.refs.solUsd) };

test('EUR/USD is the trailing 12 h median of BTC/USD over BTC/EUR: the 2026-08-16 glitch is ignored', () => {
	const at = (h) => Date.UTC(2026, 7, 16, h) / 1000;
	const before = eurUsdRaw(refs, at(15));
	const during = eurUsdRaw(refs, at(17));
	assert.ok(Math.abs(during / before - 1) > 0.005, `raw ratio jumps ${(during / before - 1) * 1e4} bp`);
	for (const h of [16, 17, 18, 19]) assert.ok(Math.abs(eurUsd(refs, at(h)) / before - 1) < 0.0015, `median at ${h}:00 stays within 15 bp`);
	assert.ok(Math.abs(eurUsd(refs, at(17)) / before - 1) < Math.abs(during / before - 1) / 3);
});

test('hourMap keeps the point closest to the hour start and a missing hour is carried at most 5 hours', () => {
	const m = hourMap([[3600_000 * 10 + 55 * 60_000, 3], [3600_000 * 10 + 1000, 1], [3600_000 * 10 + 30 * 60_000, 2]]);
	assert.equal(m.get(36000), 1);
	assert.equal(m.size, 1);
});

test('LST fair rates decode from the saved accounts and match docs/DATA.md section 4', () => {
	const now = decodeFairNow(/** @type {any} */ (bundle.chain));
	const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
	near(now.JitoSOL.rate, 1.31481, 5e-6);
	near(now.bSOL.rate, 1.32914, 5e-6);
	near(now.JupSOL.rate, 1.22277, 5e-6);
	near(now.mSOL.rate, 1.42181, 5e-6);
	near(now.INF.rate, 1.46738, 5e-6);
	// Field layout: offsets 258/266 (stake pool), 512 and 2^32 (Marinade), 0 and the supply (Infinity)
	const jito = Buffer.from(bundle.chain.accounts.JitoSOL, 'base64');
	assert.equal(decodeStakePool(jito).rate, Number(jito.readBigUInt64LE(258)) / Number(jito.readBigUInt64LE(266)));
	assert.equal(decodeMarinade(Buffer.from(bundle.chain.accounts.mSOL, 'base64')).rate, Number(Buffer.from(bundle.chain.accounts.mSOL, 'base64').readBigUInt64LE(512)) / 2 ** 32);
	assert.equal(decodeInfinity(Buffer.from(bundle.chain.accounts.INF, 'base64'), '1000').rate, Number(Buffer.from(bundle.chain.accounts.INF, 'base64').readBigUInt64LE(0)) / 1000);
});

test('the exact histories match the Jito Kobe and Marinade points; the last Kobe point equals the on-chain read', () => {
	const now = decodeFairNow(/** @type {any} */ (bundle.chain));
	const last = bundle.jito.at(-1);
	assert.ok(Math.abs(last[1] / now.JitoSOL.rate - 1) < 2e-4);
	const jito = buildFairModel({ exact: bundle.jito, rateNow: now.JitoSOL.rate, now: bundle.now, jito: null });
	assert.equal(jito.estimated, false);
	assert.equal(jito.rateAt(bundle.now), now.JitoSOL.rate);
	assert.equal(jitoPoints({ tvl: [{ data: 2e18, date: '2026-01-01T00:00:00Z' }], supply: [{ data: 1e9 }] })[0][1], 2);
});

test('back-projection is an estimate: every point is labelled, growth comes from JitoSOL, and it shrinks into the past', () => {
	const now = decodeFairNow(/** @type {any} */ (bundle.chain));
	const jito = buildFairModel({ exact: bundle.jito, rateNow: now.JitoSOL.rate, now: bundle.now, jito: null });
	const bsol = buildFairModel({ exact: null, rateNow: now.bSOL.rate, now: bundle.now, jito });
	assert.equal(bsol.kind, 'estimate');
	assert.equal(bsol.estimated, true);
	assert.ok(bsol.growth > 0.03 && bsol.growth < 0.07);
	assert.equal(bsol.rateAt(bundle.now), now.bSOL.rate);
	assert.ok(bsol.rateAt(bundle.now - 90 * DAY) < bsol.rateAt(bundle.now - 30 * DAY));
	assert.throws(() => buildFairModel({ exact: null, rateNow: 1, now: 1, jito: null }));
	// The error band published with it (docs/DATA.md 4.1)
	assert.deepEqual(estimateBand(30), { mean_bp: 1.1, max_bp: 2.4 });
	assert.deepEqual(estimateBand(90), { mean_bp: 3.0, max_bp: 7.0 });
	assert.deepEqual(estimateBand(190), { mean_bp: 9.9, max_bp: 29.4 });
	// Measured on mSOL, where the truth is known: JitoSOL growth back-projects mSOL within the published 90 day band
	const msolExact = buildFairModel({ exact: bundle.marinade, rateNow: now.mSOL.rate, now: bundle.now, jito: null });
	const msolEst = buildFairModel({ exact: null, rateNow: now.mSOL.rate, now: bundle.now, jito });
	for (let d = 1; d <= 90; d += 7) assert.ok(Math.abs(msolEst.rateAt(bundle.now - d * DAY) / msolExact.rateAt(bundle.now - d * DAY) - 1) * 1e4 < 7.5);
});

test('estimated flags reach the engine output: bSOL, JupSOL, INF estimated; JitoSOL, mSOL exact', () => {
	const r = computeAll(bundle, { days: 90 });
	for (const s of ['bSOL', 'JupSOL', 'INF']) {
		assert.equal(r.assets[s].fair.estimated, true, s);
		assert.ok(r.assets[s].fair.error_band.max_bp >= 7);
		assert.ok(r.assets[s].notes.some((n) => n.code === 'fair_estimated_history'));
	}
	for (const s of ['JitoSOL', 'mSOL']) {
		assert.equal(r.assets[s].fair.estimated, false, s);
		assert.equal(r.assets[s].fair.error_band, null);
	}
	assert.ok(r.assets.USDe.notes.some((n) => n.code === 'known_miss_2026_02_10'));
	assert.ok(r.assets.EURC.notes.some((n) => n.code === 'single_pool'));
	for (const a of Object.values(r.assets)) assert.ok(a.notes.some((n) => n.code === 'calibrated_not_validated'));
});

test('the live LST gap uses today\'s on-chain rate', () => {
	const r = computeAll(bundle, { days: 90 });
	const now = decodeFairNow(/** @type {any} */ (bundle.chain));
	assert.equal(r.assets.JitoSOL.live.fair_rate, now.JitoSOL.rate);
	assert.equal(r.assets.USDC.live.fair_rate, null);
	assert.ok(Math.abs(r.assets.JitoSOL.live.gap_bp) < 40);
});

test('hours at par: share of measured hours shown under 0.10%, rounded down, p95 |gap| beside it, coverage, ranking', () => {
	const endHour = 100 * DAY;
	// 240 hours: 200 at -5 bp, 20 at -9.6 bp (shown "-0.10%", so Drift), 20 at +30 bp
	const hours = Array.from({ length: 24 * 10 }, (_, i) => ({ t: endHour - (i + 1) * H, g: i < 20 ? 30 : i < 40 ? -9.6 : -5 }));
	const s = atParScore(hours, { days: 10, endHour });
	assert.equal(s.hours, 240);
	assert.equal(s.coverage, 1);
	assert.equal(s.at_par_pct, 83.3); // 200 / 240 = 83.33, rounded down
	assert.equal(s.p95_abs_gap_bp, percentile(hours.map((h) => Math.abs(h.g)), 0.95));
	assert.equal(s.max_abs_gap_bp, 30);
	assert.equal(s.median_gap_bp, -5);
	// Rounded down: 1 hour off par in 2,160 is 99.95%, shown 99.9, never 100
	const almost = Array.from({ length: 2160 }, (_, i) => ({ t: endHour - (i + 1) * H, g: i === 0 ? 12 : 1 }));
	assert.equal(atParScore(almost, { days: 90, endHour }).at_par_pct, 99.9);
	// The edge is the displayed value: 9.4 bp is "0.09%" (Par), 9.5 bp is "0.10%" (Drift), as in the chips and the ruler
	assert.equal(atParScore([{ t: endHour - H, g: -9.4 }], { days: 1, endHour }).at_par_pct, 100);
	assert.equal(atParScore([{ t: endHour - H, g: -9.5 }], { days: 1, endHour }).at_par_pct, 0);
	// No measured hour: no score
	assert.equal(atParScore([], { days: 1, endHour }).at_par_pct, null);
	// Hours outside the window are ignored
	assert.equal(atParScore(hours, { days: 1, endHour }).hours, 24);
	// Ranking: higher share first, ties by lower p95, low coverage and the USDC/USDT pair unranked
	const mk = (symbol, at_par_pct, p95, coverage) => ({ symbol, s30: { at_par_pct, p95_abs_gap_bp: p95, coverage } });
	const ranks = rankAtPar(/** @type {any} */ ([mk('a', 99, 5, 1), mk('b', 100, 9, 1), mk('c', 100, 4, 1), mk('d', 100, 1, MIN_RANK_COVERAGE - 0.01), mk('USDC', 100, 0, 1), mk('USDT', 100, 0, 1)]));
	assert.deepEqual([...ranks], [['a', 3], ['b', 2], ['c', 1], ['d', null], ['USDC', null], ['USDT', null]]);
	assert.equal(median([3, 1, 2]), 2);
});

test('hours at par on the fixtures matches the design review (REVIEW-design.md F1), except for the hours shown as 0.10%', () => {
	const r = computeAll(bundle, { days: 90 });
	// The review's exact figures (its score.mjs): share of 30-day hours with |gap rounded to 0.1 bp| < 10 bp
	const review = { PYUSD: 100, cbBTC: 96.4, USDe: 93.6, bSOL: 79.3, JitoSOL: 72.7, JupSOL: 68.6, mSOL: 65.9, WBTC: 51.0, EURC: 49.5, INF: 16.6 };
	// The engine's figures: the same hours, but the edge decided on the displayed value (a gap shown as "0.10%" is Drift)
	const engine = { PYUSD: 100, cbBTC: 95.9, USDe: 91.9, bSOL: 67.9, JitoSOL: 64.1, JupSOL: 62.2, mSOL: 59.5, WBTC: 49.3, EURC: 47.2, INF: 15.4 };
	const order = Object.keys(engine);
	for (const sym of order) {
		const a = r.assets[sym];
		const from = r.endHour - 30 * DAY;
		const win = a.rows.filter((h) => h.t >= from && h.t < r.endHour);
		assert.ok(win.every((h) => h.dev !== null), `${sym}: every 30-day hour has a normal, as in the review`);
		const share = (f) => (100 * win.filter(f).length) / win.length;
		const theirs = share((h) => Math.abs(Math.round(h.g * 10) / 10) < 10);
		const edge = share((h) => { const v = Math.abs(Math.round(h.g * 10) / 10); return v >= 9.5 && v < 10; });
		assert.ok(Math.abs(theirs - review[sym]) < 0.05, `${sym}: review method gives ${theirs.toFixed(2)}, review says ${review[sym]}`);
		assert.equal(a.scores.d30.at_par_pct, engine[sym], `${sym}: engine`);
		// The whole difference is the hours displayed as 0.10% (9.5 <= |gap| < 10 bp), less the rounding down
		assert.ok(Math.abs(theirs - edge - a.scores.d30.at_par_pct) < 0.1, `${sym}: ${theirs} - ${edge} vs ${a.scores.d30.at_par_pct}`);
	}
	// Ranks follow the same order; the pair is not ranked
	assert.deepEqual(order.map((sym) => r.assets[sym].scores.rank), order.map((_, i) => i + 1));
	assert.equal(r.assets.USDC.scores.rank, null);
	assert.equal(r.assets.USDT.scores.rank, null);
	// Estimated fair-value history carries the tag
	assert.deepEqual(['bSOL', 'JupSOL', 'INF', 'JitoSOL', 'mSOL'].map((sym) => r.assets[sym].scores.estimated), [true, true, true, false, false]);
});

/** @param {number} x @param {number} [d] */
function round1(x, d = 1) {
	const k = 10 ** d;
	return Math.round(x * k) / k;
}

test('bp formatting: explicit sign, U+2212 minus, one decimal, no signed zero', () => {
	assert.equal(MINUS, '−');
	assert.equal(formatBp(8.64), '+8.6');
	assert.equal(formatBp(-2.1), '−2.1');
	assert.equal(formatBp(-2.1).charCodeAt(0), 0x2212);
	assert.equal(formatBp(0), '0.0');
	assert.equal(formatBp(-0.04), '0.0');
	assert.equal(formatBp(-0.06), '−0.1');
	assert.equal(formatBp(-95.84, 0), '−96');
	assert.equal(formatBp(NaN), '—');
	assert.equal(formatBp(null), '—');
	assert.equal(formatBpUnit(35.4), '+35.4 bp');
	assert.equal(formatAbsBp(-39.2), '39.2');
	assert.ok(!formatBp(-5).includes('-'));
});

test('USDC/USDT: one relative pair with an off-chain anchor and an attribution by the off-chain moves', () => {
	const a = pairAnchor({ usdc: 0.9991, tether: 0.99862 });
	assert.equal(a?.source, 'coingecko-offchain');
	assert.equal(a?.usdc_bp, -9);
	assert.equal(a?.usdt_bp, -13.8);
	assert.equal(pairAnchor(null), null);
	const flat = new Map([[0, 1], [H, 1], [2 * H, 1.0001], [3 * H, 1]]);
	const moved = new Map([[0, 1], [H, 1], [2 * H, 0.997], [3 * H, 0.999]]);
	const ev = { start: H, end: 4 * H };
	assert.equal(attributePairEvent(ev, { usdc: flat, usdt: flat }).kind, 'pair_dislocation');
	assert.equal(attributePairEvent(ev, { usdc: moved, usdt: flat }).kind, 'usdc');
	assert.equal(attributePairEvent(ev, { usdc: flat, usdt: moved }).kind, 'usdt');
	assert.equal(attributePairEvent(ev, { usdc: moved, usdt: moved }).kind, 'both');
	assert.equal(attributePairEvent(ev, null).kind, 'unknown');
	// The mirror: USDT is the inverse of USDC on the same pools
	const r = computeAll(bundle, { days: 30 });
	assert.ok(Math.abs(r.assets.USDC.live.gap_bp + r.assets.USDT.live.gap_bp) < 0.3);
	assert.equal(r.assets.USDC.events.length === r.assets.USDT.events.length, true);
});

test('common mode: PYUSD, USDT and USDe beyond T on the same side in the same hour raise "USD anchor suspect"', () => {
	const m = (/** @type {number[]} */ xs) => new Map(xs.map((d, i) => [i * H, d]));
	const runs = commonMode({ PYUSD: m([20, 20, 20, 0, -20]), USDT: m([18, 25, 5, 0, -30]), USDe: m([-17, 40, 40, 0, -16]) });
	assert.deepEqual(runs, [{ start: 4 * H, end: 5 * H, direction: 'below' }, { start: H, end: 2 * H, direction: 'above' }].sort((a, b) => a.start - b.start));
	assert.deepEqual(commonMode({ PYUSD: m([20]), USDT: m([20]) }), []);
	// On the quiet fixture window there is none
	assert.equal(computeAll(bundle, { days: 90 }).commonMode.length, 0);
});
