// The bitcoin reference must be read at the same moment as the pool close it prices (docs/DATA.md 1.3). Synthetic markets: the
// wrappers sit exactly at par with bitcoin at every close, and bitcoin falls fast inside the latest hour.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assetsPayload } from '#lib/peg/api.js';
import { computeAll } from '#lib/peg/engine.js';
import { DAY, H } from '#lib/peg/math.js';
import { btcCommonMode } from '#lib/peg/pair.js';
import { at, atClose, hourMap } from '#lib/peg/refs.js';
import { ASSETS } from '#lib/peg/registry.js';

const MIN = 60;
const END = 1_796_400_000 - (1_796_400_000 % H); // an hour start: the open hour
const BTC = ['cbBTC', 'WBTC'];
const SOL_USD = 64;
const pools = ASSETS.filter((a) => BTC.includes(a.symbol)).flatMap((a) => a.pools.map((p) => ({ ...p, symbol: a.symbol })));

/**
 * A market where bitcoin is flat at 51,108 until the open hour, then falls `dropBp` by `now`. Every pool closes at bitcoin's price of
 * its close (times `poolOff` per symbol and hour), so the true gap is 0 everywhere. CoinGecko publishes 5-minute points `lagMin` late.
 * @param {{ now: number, dropBp: number, lagMin: number, poolOff?: (symbol: string, t: number) => number, refOff?: (t: number) => number }} o
 */
function market({ now, dropBp, lagMin, poolOff = () => 0, refOff = () => 0 }) {
	const btcAt = (/** @type {number} */ s) => 51_108 * (1 + (s <= END ? 0 : (dropBp / 1e4) * Math.min(1, (s - END) / (now - END))));
	/** @type {[number, number][]} */
	const btcUsd = [];
	/** @type {[number, number][]} */
	const solUsd = [];
	for (let s = END - 12 * DAY; s <= now - lagMin * MIN; s += s < END - DAY ? H : 5 * MIN) {
		btcUsd.push([s * 1000, btcAt(s) * (1 + refOff(s) / 1e4)]);
		solUsd.push([s * 1000, SOL_USD]);
	}
	/** @type {Record<string, number[][]>} */
	const candles = {};
	for (const p of pools) {
		const list = [];
		for (let t = END - 12 * DAY; t <= END; t += H) {
			const close = Math.min(t + H, now);
			const c = btcAt(close) * (1 + poolOff(p.symbol, t) / 1e4) / (p.partner === 'SOL' ? SOL_USD : 1);
			list.push([t, c, c, c, c, (p.partner === 'SOL' ? 10_000 / SOL_USD : 10_000)]);
		}
		candles[p.address] = list;
	}
	return { now, pools: candles, refs: { btcUsd, btcEur: [], solUsd } };
}

const run = (/** @type {any} */ b) => computeAll(b, { days: 5, warmupDays: 7, symbols: BTC });

test('open hour: a fresh pool close against a bitcoin price from the hour start is not a gap; the live gap is the last published close', () => {
	// 57 minutes into the hour bitcoin is 95 bp lower than at :00 and CoinGecko's newest point is 7 minutes old (the 2026-12-04 case)
	const now = END + 57 * MIN;
	const b = market({ now, dropBp: -95, lagMin: 7 });
	// The trap: the open hour's close priced with the reference of the hour start (the old carry-forward) reads about −95 bp
	const close = /** @type {number[]} */ (b.pools[pools[0].address].at(-1))[4];
	const naive = (close / at(hourMap(b.refs.btcUsd), END + H) - 1) * 1e4;
	assert.ok(naive < -90, `naive open-hour gap ${naive}`);
	const r = run(b);
	for (const s of BTC) {
		const a = r.assets[s];
		assert.equal(a.live.partial, false, `${s} has no open-hour reading`);
		assert.equal(a.live.t, END - H, `${s} is read at the last close`);
		assert.equal(a.live.read_at, END, 'labelled with its own close');
		assert.ok(Math.abs(a.live.gap_bp) < 0.5, `${s} gap ${a.live.gap_bp}`);
		assert.equal(a.state, 'normal', `${s} is not "watch" on a timing artefact`);
		// The live gap is the last point of the hourly series
		assert.equal(a.rows.at(-1).t, a.live.t);
		// The reference shown beside it is bitcoin at that same close
		assert.ok(Math.abs(a.ref_usd - 51_108) < 1e-6);
	}
});

test('the hour that just closed is not priced until CoinGecko publishes the point of its close', () => {
	// The hour [END - H, END) ended 2 minutes ago with bitcoin 95 bp lower; the newest CoinGecko point is from 5 minutes before the close
	const fell = (/** @type {number} */ s) => (s <= END - H ? 0 : -95 * Math.min(1, (s - (END - H)) / H));
	const now = END + 2 * MIN;
	const b = market({ now, dropBp: 0, lagMin: 7 });
	const scale = (/** @type {number} */ s) => 1 + fell(s) / 1e4;
	b.refs.btcUsd = b.refs.btcUsd.map(([ms, p]) => [ms, p * scale(ms / 1000)]);
	for (const p of pools) b.pools[p.address] = b.pools[p.address].map((c) => { const k = scale(Math.min(c[0] + H, now)); return [c[0], c[1] * k, c[2] * k, c[3] * k, c[4] * k, c[5]]; });
	const r = run(b);
	for (const s of BTC) {
		const a = r.assets[s];
		assert.ok(!a.rows.some((h) => h.t === END - H), `${s}: the unpriced hour is unknown, not a −95 bp hour`);
		assert.equal(a.live.t, END - 2 * H);
		assert.ok(Math.abs(a.live.gap_bp) < 0.5);
		assert.equal(a.state, 'normal');
	}
	// Once the point of the close is published the hour is measured, at par
	const later = { ...b, now: END + 12 * MIN, refs: { ...b.refs, btcUsd: [...b.refs.btcUsd, [END * 1000, 51_108 * scale(END)]] } };
	const r2 = run(/** @type {any} */ (later));
	for (const s of BTC) {
		assert.equal(r2.assets[s].live.t, END - H);
		assert.ok(Math.abs(r2.assets[s].live.gap_bp) < 0.5, `${s} ${r2.assets[s].live.gap_bp}`);
	}
});

test('atClose: the point of the close, a hole inside history carried as before, nothing past the newest point', () => {
	const m = hourMap([[10 * H * 1000, 1], [11 * H * 1000 + 20 * MIN * 1000, 2], [13 * H * 1000, 3], [13 * H * 1000 + 50 * MIN * 1000, 4], [14 * H * 1000 + 40 * MIN * 1000, 5]]);
	assert.equal(atClose(m, 10 * H), 1);
	assert.equal(atClose(m, 12 * H), 2, 'a hole inside the history is carried (and the late 11:20 point is kept there, as calibrated)');
	assert.equal(atClose(m, 11 * H), 2);
	assert.equal(atClose(m, 13 * H), 3);
	assert.ok(Number.isNaN(atClose(m, 14 * H)), 'the newest hour has only a point 40 min after the close');
	assert.ok(Number.isNaN(atClose(m, 15 * H)), 'past the newest point');
	assert.equal(at(m, 15 * H), 5, 'the old carry-forward would have used it');
});

test('BTC reference check: both wrappers off together by a similar amount flag the reference, not the assets', () => {
	const m = (/** @type {number[]} */ xs) => new Map(xs.map((v, i) => [i * H, v]).filter(([, v]) => v !== 0));
	assert.deepEqual(btcCommonMode({ cbBTC: m([-80, -80, 0, -200, 70]), WBTC: m([-75, -60, -90, -70, -70]) }, 50), [{ start: 0, end: 2 * H, direction: 'below' }]);
	// A bad CoinGecko bitcoin print, +80 bp for the last 3 closed hours: both wrappers read about −80 bp with all their pools agreeing
	const glitch = (/** @type {number} */ s) => (s >= END - 2 * H && s <= END ? 80 : 0);
	const now = END + 20 * MIN;
	const r = run(market({ now, dropBp: 0, lagMin: 7, refOff: glitch }));
	assert.equal(r.btcCommonMode.length, 1);
	for (const s of BTC) {
		const a = r.assets[s];
		assert.ok(a.live.deviation_bp < -70, `${s} ${a.live.deviation_bp}`);
		assert.equal(a.live.reference_suspect, true);
		assert.notEqual(a.state, 'watch');
		assert.ok(a.events.length && a.events.every((e) => e.annotations.some((x) => x.code === 'btc_reference_suspect')), `${s} event annotated, not removed`);
	}
	assert.deepEqual(assetsPayload(r, {}, { generatedAt: now, source: 'test' }).btc_common_mode, r.btcCommonMode);
	// One wrapper alone off: that is about the asset, so it is "watch" (or an event) as before
	const alone = run(market({ now, dropBp: 0, lagMin: 7, poolOff: (s, t) => (s === 'cbBTC' && t === END - H ? -90 : 0) }));
	assert.equal(alone.btcCommonMode.length, 0);
	assert.equal(alone.assets.cbBTC.state, 'watch');
	assert.equal(alone.assets.cbBTC.live.reference_suspect, false);
	assert.equal(alone.assets.WBTC.state, 'normal');
});
