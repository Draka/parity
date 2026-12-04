// The event rule v1 (docs/DATA.md 3.2), ported 1:1 from tools/probe/rule.mjs and extended to also return the per-hour
// baseline and deviation. Pure functions over `rows = [{ t, items: [{ id, dex, g, v }] }]` sorted by hour start `t`:
//   g = pool close gap in bp versus the reference unit, v = USD volume of that pool-hour.
import { RULE } from './registry.js';
import { H, median } from './math.js';

/**
 * @typedef {object} Item
 * @property {string} id pool address
 * @property {string} dex
 * @property {number} g close gap in bp versus the reference unit
 * @property {number} v USD volume of the pool-hour
 * @property {number} [p] close price in partner units (kept for the live LST gap)
 */
/** @typedef {{ t: number, items: Item[] }} Row */
/** @typedef {{ t: number, g: number, el: Item[], v: number }} ConsensusHour */

/**
 * Eligible pool-hours: a close within 1,000 bp of the reference (anything further is a data error) and at least $250 of volume
 * in the hour. A lone eligible pool needs $1,000. Consensus = PLAIN median of the eligible closes (volume only decides eligibility:
 * a volume-weighted median let one pool with 60% of the volume set the price while three others sat within 5 bp).
 * @param {Row[]} rows @param {typeof RULE} [C]
 * @returns {ConsensusHour[]}
 */
export function consensus(rows, C = RULE) {
	/** @type {ConsensusHour[]} */
	const out = [];
	for (const r of rows) {
		const el = r.items.filter((i) => Number.isFinite(i.g) && Math.abs(i.g) <= C.MAX_PLAUSIBLE_BP && i.v >= C.POOL_MIN_USD);
		if (!el.length) continue;
		if (el.length === 1 && el[0].v < C.SOLO_MIN_USD) continue;
		out.push({ t: r.t, g: median(el.map((i) => i.g)), el, v: el.reduce((s, i) => s + i.v, 0) });
	}
	return out;
}

/**
 * @typedef {object} HourResult
 * @property {number} t hour start
 * @property {number} g consensus gap, bp
 * @property {number} n eligible pools
 * @property {number} v USD volume of the eligible pools
 * @property {number | null} base trailing 7-day baseline (non-flagged hours only); null until 24 points exist
 * @property {number | null} dev g - base
 * @property {boolean} flagged the hour qualifies (|dev| >= T and min(2, n) pools beyond T on the same side)
 * @property {string[]} agree ids of the pools beyond T on the side of `dev`
 */

/**
 * @typedef {object} PegEvent
 * @property {number} start first qualifying hour (unix s)
 * @property {number} end last qualifying hour + 1 h
 * @property {number} qualifying_hours
 * @property {number} span_hours
 * @property {number} peak_bp largest deviation from the baseline, signed
 * @property {number} gap_at_peak_bp the consensus gap itself at the peak
 * @property {number} baseline_bp baseline at the peak
 * @property {number} peak_t
 * @property {number} usd_volume
 * @property {number} max_pools
 * @property {number} max_agreeing the most pools that agreed in one qualifying hour
 * @property {'multi_pool' | 'single_pool'} confidence
 * @property {'below' | 'above'} direction
 * @property {{ address: string, dex: string }[]} pools pools that were beyond T on the event's side in at least one qualifying hour
 * @property {boolean} ongoing the last qualifying hour is the latest complete hour
 */

/**
 * Runs the rule for one asset.
 * 1. consensus per hour; 2. baseline = median of the consensus over the previous 168 h, only hours NOT flagged, needs 24 points;
 * 3. qualifying hour: |g - baseline| >= T and min(2, eligible pools) pools individually >= T from the baseline on the same side;
 * 4. event = at least D qualifying hours of one sign with at most 3 hours between consecutive ones.
 * Hours at or after `asOfHour` (the partial current hour) never take part; they are returned as `partial` for the live view.
 * @param {Row[]} rows @param {{ T: number, D?: number }} cfg
 * @param {{ asOfHour?: number, C?: typeof RULE }} [opts]
 * @returns {{ hours: HourResult[], events: PegEvent[], partial: HourResult | null, baselineNow: number | null }}
 */
export function analyze(rows, cfg, { asOfHour = Infinity, C = RULE } = {}) {
	const s = consensus(rows, C);
	/** @type {[number, number][]} non-flagged hours */
	const hist = [];
	/** @type {HourResult[]} */
	const hours = [];
	/** @type {(HourResult & { dev: number, base: number, items: Item[] })[]} */
	const q = [];
	/** @type {HourResult | null} */
	let partial = null;
	let baselineNow = /** @type {number | null} */ (null);
	for (const p of s) {
		const window = hist.filter((h) => p.t - h[0] <= C.BASELINE_HOURS * H).map((h) => h[1]);
		/** @type {HourResult} */
		const base = { t: p.t, g: p.g, n: p.el.length, v: p.v, base: null, dev: null, flagged: false, agree: [] };
		if (window.length >= C.BASELINE_MIN_POINTS) {
			const b = median(window);
			const dev = p.g - b;
			const side = p.el.filter((i) => Math.sign(i.g - b) === Math.sign(dev) && Math.abs(i.g - b) >= cfg.T);
			base.base = b;
			base.dev = dev;
			base.agree = side.map((i) => i.id);
			base.flagged = Math.abs(dev) >= cfg.T && side.length >= Math.min(2, p.el.length);
		}
		if (p.t >= asOfHour) {
			if (p.t === asOfHour) partial = base;
			continue;
		}
		hours.push(base);
		if (base.base === null) {
			hist.push([p.t, p.g]);
			continue;
		}
		baselineNow = base.base;
		if (base.flagged) q.push({ ...base, dev: /** @type {number} */ (base.dev), base: base.base, items: p.el });
		else hist.push([p.t, p.g]);
		while (hist.length && p.t - hist[0][0] > C.BASELINE_HOURS * H) hist.shift();
	}
	// Clusters: same sign, at most CLUSTER_GAP_HOURS hours between qualifying hours
	/** @type {{ first: number, last: number, sign: number, pts: typeof q }[]} */
	const clusters = [];
	/** @type {(typeof clusters)[number] | null} */
	let cur = null;
	for (const p of q) {
		if (cur && Math.sign(p.dev) === cur.sign && (p.t - cur.last) / H <= C.CLUSTER_GAP_HOURS + 1) {
			cur.pts.push(p);
			cur.last = p.t;
		} else {
			cur = { first: p.t, last: p.t, sign: Math.sign(p.dev), pts: [p] };
			clusters.push(cur);
		}
	}
	const lastComplete = Number.isFinite(asOfHour) ? asOfHour : (s.at(-1)?.t ?? 0) + H;
	const minHours = cfg.D ?? C.MIN_QUALIFYING_HOURS;
	/** @type {PegEvent[]} */
	const events = clusters
		.filter((e) => e.pts.length >= minHours)
		.map((e) => {
			const peak = e.pts.reduce((a, x) => (Math.abs(x.dev) > Math.abs(a.dev) ? x : a));
			/** @type {Map<string, string>} */
			const pools = new Map();
			for (const x of e.pts) for (const i of x.items) if (x.agree.includes(i.id)) pools.set(i.id, i.dex);
			return {
				start: e.first,
				end: e.last + H,
				qualifying_hours: e.pts.length,
				span_hours: (e.last - e.first) / H + 1,
				peak_bp: +peak.dev.toFixed(1),
				gap_at_peak_bp: +(peak.dev + peak.base).toFixed(1),
				baseline_bp: +peak.base.toFixed(1),
				peak_t: peak.t,
				usd_volume: Math.round(e.pts.reduce((a, x) => a + x.v, 0)),
				max_pools: Math.max(...e.pts.map((x) => x.n)),
				// the most pools that agreed in any one qualifying hour (not every hour had them all)
				max_agreeing: Math.max(...e.pts.map((x) => x.agree.length)),
				confidence: e.pts.some((x) => x.n >= 2) ? 'multi_pool' : 'single_pool',
				direction: peak.dev < 0 ? 'below' : 'above',
				pools: [...pools].map(([address, dex]) => ({ address, dex })),
				ongoing: e.last + H >= lastComplete
			};
		});
	return { hours, events, partial, baselineNow };
}

/**
 * Severity label of an event (the UI words: Minor event, Depeg, Major depeg): peak below 2x T "minor", 2x to 5x "depeg", above 5x (or above 100 bp) "major".
 * @param {number} peakBp @param {number} T @returns {'minor' | 'depeg' | 'major'}
 */
export function severity(peakBp, T) {
	const a = Math.abs(peakBp);
	if (a > 5 * T || a > 100) return 'major';
	return a < 2 * T ? 'minor' : 'depeg';
}

/**
 * @typedef {object} NearMiss
 * @property {number} start first hour (unix s)
 * @property {number} end last hour + 1 h
 * @property {number} hours hours in the group
 * @property {number} peak_bp largest deviation from the baseline, signed
 * @property {number} gap_at_peak_bp
 * @property {number} baseline_bp
 * @property {'below' | 'above'} direction
 * @property {'too_short' | 'pools_disagree' | 'below_volume_floor' | 'alone_below_solo_floor' | 'thin_volume'} reason
 * @property {number} needed the rule's requirement the group failed: hours (too_short), pools (pools_disagree), USD per pool-hour
 *   (below_volume_floor: no pool reached $250), USD for a lone pool (alone_below_solo_floor: exactly one pool reached $250, under the
 *   $1,000 a lone pool needs), or the lone-pool $1,000 for `thin_volume` (consecutive hours of both kinds)
 * @property {number} pools eligible pools in the peak hour (0 when none was eligible)
 * @property {number} usd_volume USD traded in the group
 */

/**
 * Moves past the threshold that did not become an event, with the reason. Pure reading of the rule's inputs: it never changes the
 * hours or events `analyze` returns.
 * - `too_short`: qualifying hours, but fewer than D in a row (needs D);
 * - `pools_disagree`: the consensus was past T but fewer than min(2, pools) pools were (needs 2);
 * - `below_volume_floor`: a pool closed past T from its asset's baseline in an hour where no pool reached the volume floor (needs $250);
 * - `alone_below_solo_floor`: the same, in an hour where exactly one pool reached $250 but not the $1,000 a lone pool needs;
 * - `thin_volume`: consecutive hours of the two kinds above (one group, one sentence that names both floors).
 * @param {Row[]} rows @param {ReturnType<typeof analyze>} res @param {{ T: number, D?: number }} cfg
 * @param {{ asOfHour?: number, C?: typeof RULE }} [opts]
 * @returns {NearMiss[]}
 */
export function nearMisses(rows, res, cfg, { asOfHour = Infinity, C = RULE } = {}) {
	const D = cfg.D ?? C.MIN_QUALIFYING_HOURS;
	const inEvent = (/** @type {number} */ t) => res.events.some((e) => t >= e.start && t < e.end);
	/** @type {{ t: number, dev: number, base: number, g: number, reason: NearMiss['reason'], n: number, v: number }[]} */
	const pts = [];
	for (const h of res.hours) {
		if (h.base === null || h.dev === null || inEvent(h.t) || Math.abs(h.dev) < cfg.T) continue;
		pts.push({ t: h.t, dev: h.dev, base: h.base, g: h.g, reason: h.flagged ? 'too_short' : 'pools_disagree', n: h.n, v: h.v });
	}
	const have = new Map(res.hours.map((h) => [h.t, h]));
	let base = /** @type {number | null} */ (null);
	for (const r of rows) {
		if (r.t >= asOfHour) break;
		const h = have.get(r.t);
		if (h) {
			base = h.base ?? base;
			continue;
		}
		if (base === null || inEvent(r.t)) continue;
		const b = base;
		const off = r.items.filter((i) => Number.isFinite(i.g) && Math.abs(i.g) <= C.MAX_PLAUSIBLE_BP && i.v >= 1 && Math.abs(i.g - b) >= cfg.T);
		if (!off.length) continue;
		const top = off.reduce((a, i) => (Math.abs(i.g - b) > Math.abs(a.g - b) ? i : a));
		// No consensus means either no pool reached $250, or exactly one did and it was under the $1,000 a lone pool needs
		const floorOk = r.items.filter((i) => Number.isFinite(i.g) && Math.abs(i.g) <= C.MAX_PLAUSIBLE_BP && i.v >= C.POOL_MIN_USD).length;
		pts.push({ t: r.t, dev: top.g - b, base: b, g: top.g, reason: floorOk === 1 ? 'alone_below_solo_floor' : 'below_volume_floor', n: 0, v: off.reduce((s, i) => s + i.v, 0) });
	}
	pts.sort((a, b) => a.t - b.t);
	/** @type {(typeof pts)[]} */
	const groups = [];
	for (const p of pts) {
		const g = groups.at(-1);
		const last = g?.at(-1);
		const gapOk = last && (last.reason === 'too_short' ? (p.t - last.t) / H <= C.CLUSTER_GAP_HOURS + 1 : p.t - last.t <= H);
		const family = (/** @type {string} */ r) => (r === 'alone_below_solo_floor' ? 'below_volume_floor' : r);
		if (g && last && family(last.reason) === family(p.reason) && Math.sign(last.dev) === Math.sign(p.dev) && gapOk) g.push(p);
		else groups.push([p]);
	}
	return groups
		.filter((g) => g[0].reason !== 'too_short' || g.length < D)
		.map((g) => {
			const peak = g.reduce((a, x) => (Math.abs(x.dev) > Math.abs(a.dev) ? x : a));
			const kinds = new Set(g.map((x) => x.reason));
			/** @type {NearMiss['reason']} */
			const reason = kinds.size > 1 ? 'thin_volume' : g[0].reason;
			return {
				start: g[0].t,
				end: /** @type {{ t: number }} */ (g.at(-1)).t + H,
				hours: g.length,
				peak_bp: +peak.dev.toFixed(1),
				gap_at_peak_bp: +peak.g.toFixed(1),
				baseline_bp: +peak.base.toFixed(1),
				direction: peak.dev < 0 ? 'below' : 'above',
				reason,
				needed: reason === 'too_short' ? D : reason === 'pools_disagree' ? 2 : reason === 'below_volume_floor' ? C.POOL_MIN_USD : C.SOLO_MIN_USD,
				pools: peak.n,
				usd_volume: Math.round(g.reduce((s, x) => s + x.v, 0))
			};
		});
}
