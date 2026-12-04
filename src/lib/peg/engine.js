// The engine: raw data bundle in, per-asset hourly series, events, live gap, scores and notes out. Pure and deterministic:
// the same bundle gives the same events, so events do not flicker between deployments.
import { ASSETS, RULE, assetBySymbol, withDeps } from './registry.js';
import { buildFairModel, decodeFairNow, estimateBand } from './fair.js';
import { DAY, H, hourOf, median, round } from './math.js';
import { notesFor } from './notes.js';
import { attributePairEvent, commonMode, overlapsCommonMode } from './pair.js';
import { eurUsd, hourMap, ref } from './refs.js';
import { analyze, consensus, nearMisses, severity } from './rule.js';
import { buildRows, candleMap } from './series.js';
import { rankStability, stabilityScore } from './score.js';

/**
 * Raw data the engine needs. Everything is plain JSON: the live source, the fixtures source and the snapshot tool all produce it.
 * @typedef {object} Bundle
 * @property {number} now unix seconds
 * @property {Record<string, number[][]>} pools pool address -> candles [ts, o, h, l, c, v] (token mode, v in partner units), any order
 * @property {{ btcUsd: [number, number][], btcEur: [number, number][], solUsd: [number, number][] }} [refs] CoinGecko `prices` [ms, price]
 * @property {[number, number][]} [jito] exact JitoSOL rate points [unix s, SOL per token]
 * @property {[number, number][]} [marinade] exact mSOL rate points
 * @property {import('./fair.js').ChainRaw} [chain] raw on-chain reads
 * @property {{ usdc: [number, number][], usdt: [number, number][] }} [offchainUsd] CoinGecko hourly USD prices of USDC and USDT (pair attribution)
 */

/**
 * @typedef {import('./rule.js').PegEvent & { id: string, symbol: string, severity: 'wobble' | 'depeg' | 'major', T: number, episode: string | null, annotations: { code: string, [k: string]: any }[] }} AssetEvent
 */

/** Events of LSTs that start within 3 hours of one another belong to one market-wide episode. @param {AssetEvent[]} events */
export function groupEpisodes(events) {
	const lst = events.filter((e) => assetBySymbol(e.symbol)?.cls === 'lst').sort((a, b) => a.start - b.start);
	/** @type {AssetEvent[][]} */
	const groups = [];
	for (const e of lst) {
		const g = groups.at(-1);
		if (g && e.start - Math.max(...g.map((x) => x.start)) <= RULE.CLUSTER_GAP_HOURS * H) g.push(e);
		else groups.push([e]);
	}
	for (const g of groups) {
		if (g.length < 2) continue;
		const id = `lst-${Math.min(...g.map((e) => e.start))}`;
		for (const e of g) {
			e.episode = id;
			e.annotations.push({ code: 'lst_episode', episode: id, assets: g.map((x) => x.symbol) });
		}
	}
}

/**
 * @param {Bundle} bundle
 * @param {{ days?: number, warmupDays?: number, symbols?: string[] }} [opts] `days` = window shown; the baseline needs `warmupDays` before it
 */
export function computeAll(bundle, { days = 90, warmupDays = 7, symbols } = {}) {
	const now = bundle.now;
	const endHour = hourOf(now);
	const start = endHour - (days + warmupDays) * DAY;
	const shownFrom = endHour - days * DAY;
	const want = [...new Set((symbols ?? ASSETS.map((a) => a.symbol)).flatMap(withDeps))];
	const refs = {
		btcUsd: hourMap(bundle.refs?.btcUsd ?? []),
		btcEur: hourMap(bundle.refs?.btcEur ?? []),
		solUsd: hourMap(bundle.refs?.solUsd ?? [])
	};
	const candles = new Map(Object.entries(bundle.pools).map(([addr, list]) => [addr, candleMap(list)]));

	// Fair-rate models. JitoSOL first: the back-projection of bSOL, JupSOL and INF uses its trailing growth.
	const now_ = bundle.chain ? decodeFairNow(bundle.chain) : null;
	/** @type {Record<string, import('./fair.js').FairModel>} */
	const fair = {};
	if (now_) {
		const jito = buildFairModel({ exact: bundle.jito ?? null, rateNow: now_.JitoSOL.rate, now: now_.JitoSOL.at, jito: null });
		fair.JitoSOL = jito;
		if (bundle.marinade) fair.mSOL = buildFairModel({ exact: bundle.marinade, rateNow: now_.mSOL.rate, now: now_.mSOL.at, jito: null });
		for (const s of ['bSOL', 'JupSOL', 'INF', ...(bundle.marinade ? [] : ['mSOL'])]) fair[s] = buildFairModel({ exact: null, rateNow: now_[s].rate, now: now_[s].at, jito });
	}

	/** @type {Map<number, number>} */
	let pyusdGap = new Map();
	/** @type {Record<string, any>} */
	const assets = {};
	/** @type {Record<string, Map<number, number>>} */
	const devByAsset = {};
	for (const asset of ASSETS.filter((a) => want.includes(a.symbol))) {
		if (asset.cls === 'lst' && !fair[asset.symbol]) continue;
		const model = fair[asset.symbol] ?? null;
		const gapMap = pyusdGap;
		const rows = buildRows(asset, candles, { refs, fair: model, pyusdGapBp: (t) => gapMap.get(t) ?? 0 }, start, endHour);
		// USDe/PYUSD pools are converted with PYUSD's gap in that hour: its consensus when it has one, else the close of its busiest plausible
		// pool, however small (it converts a unit, it decides nothing; a $0.35 PYUSD print is still the best PYUSD price of that hour)
		if (asset.symbol === 'PYUSD') {
			const cons = new Map(consensus(rows).map((c) => [c.t, c.g]));
			pyusdGap = new Map();
			for (const r of rows) {
				const ok = r.items.filter((i) => Number.isFinite(i.g) && Math.abs(i.g) <= RULE.MAX_PLAUSIBLE_BP && Number.isFinite(i.v));
				if (cons.has(r.t)) pyusdGap.set(r.t, /** @type {number} */ (cons.get(r.t)));
				else if (ok.length) pyusdGap.set(r.t, ok.reduce((m, i) => (i.v > m.v ? i : m)).g);
			}
		}
		const res = analyze(rows, asset, { asOfHour: endHour });
		const shown = res.hours.filter((h) => h.t >= shownFrom);
		const cons = consensus(rows);
		const last = cons.at(-1) ?? null;
		/** @type {AssetEvent[]} */
		const events = res.events
			.filter((e) => e.end > shownFrom)
			.map((e) => ({ ...e, id: `${asset.symbol}-${e.start}`, symbol: asset.symbol, severity: severity(e.peak_bp, asset.T), T: asset.T, episode: null, annotations: [] }));
		const misses = nearMisses(rows, res, asset, { asOfHour: endHour })
			.filter((m) => m.end > shownFrom)
			.map((m) => ({ ...m, id: `${asset.symbol}-nm-${m.start}`, symbol: asset.symbol, T: asset.T }));
		devByAsset[asset.symbol] = new Map(shown.filter((h) => h.dev !== null).map((h) => [h.t, /** @type {number} */ (h.dev)]));

		// Live gap: the latest consensus (the current partial hour when it has one). LSTs use today's exact on-chain rate.
		const latestHour = res.partial ? { t: res.partial.t, partial: true } : last ? { t: last.t, partial: last.t >= endHour } : null;
		const liveCons = latestHour ? cons.find((c) => c.t === latestHour.t) : null;
		/** @type {any} */
		let live = null;
		if (liveCons && latestHour) {
			const g = model ? (median(liveCons.el.map((i) => /** @type {number} */ (i.p))) / model.rateNow - 1) * 1e4 : liveCons.g;
			const base = res.partial ? res.partial.base : res.baselineNow;
			const dev = base === null || base === undefined ? null : g - base;
			live = {
				t: liveCons.t,
				partial: latestHour.partial,
				age_hours: round((now - liveCons.t) / H, 1),
				gap_bp: round(g, 1),
				baseline_bp: base === null || base === undefined ? null : round(base, 1),
				deviation_bp: dev === null ? null : round(dev, 1),
				pools: liveCons.el.length,
				usd_volume: Math.round(liveCons.v),
				fair_rate: model ? model.rateNow : null
			};
		}
		const ongoing = events.some((e) => e.ongoing);
		const stale = !live || live.age_hours > 6;
		const state = stale ? 'unknown' : ongoing || res.partial?.flagged ? 'event' : live.deviation_bp !== null && Math.abs(live.deviation_bp) >= asset.T ? 'watch' : 'normal';
		const s30 = stabilityScore(res.hours, { T: asset.T, days: 30, endHour });
		const s90 = stabilityScore(res.hours, { T: asset.T, days: 90, endHour });
		assets[asset.symbol] = {
			symbol: asset.symbol,
			rows: shown,
			events,
			misses,
			// USD value of one reference unit at the latest hour (null for the dollar): converts values already fetched, nothing more
			ref_usd: (() => {
				const v = asset.ref === 'SOL' ? ref(refs, 'solUsd', endHour) : asset.ref === 'BTC' ? ref(refs, 'btcUsd', endHour) : asset.ref === 'EUR' ? eurUsd(refs, endHour) : null;
				return v !== null && Number.isFinite(v) ? v : null;
			})(),
			live,
			state,
			scores: { d30: s30, d90: s90, rank: /** @type {number | null} */ (null) },
			fair: model && { kind: model.kind, estimated: model.estimated, rate_now: model.rateNow, read_at: model.now, growth_per_year: model.growth ?? null, error_band: model.estimated ? estimateBand(days) : null },
			notes: notesFor(asset.symbol, { coverage90: s90.coverage }),
			model
		};
	}

	const ranks = rankStability(Object.values(assets).map((a) => ({ symbol: a.symbol, s90: a.scores.d90 })));
	for (const a of Object.values(assets)) a.scores.rank = ranks.get(a.symbol) ?? null;

	// Pair attribution and common-mode annotations
	const off = bundle.offchainUsd ? { usdc: hourMap(bundle.offchainUsd.usdc), usdt: hourMap(bundle.offchainUsd.usdt) } : null;
	const modes = commonMode(devByAsset, assetBySymbol('PYUSD')?.T ?? 15);
	/** @type {AssetEvent[]} */
	const events = Object.values(assets).flatMap((a) => a.events);
	for (const a of ['PYUSD', 'USDT', 'USDe', 'USDC']) {
		const evs = /** @type {AssetEvent[]} */ (assets[a]?.events ?? []);
		overlapsCommonMode(evs, modes).forEach((hit, i) => hit && evs[i].annotations.push({ code: 'usd_anchor_suspect', text: 'PYUSD, USDT and USDe moved the same way in the same hours: USDC, the common anchor, may be the one that moved.' }));
	}
	for (const sym of ['USDC', 'USDT']) {
		for (const e of /** @type {AssetEvent[]} */ (assets[sym]?.events ?? [])) {
			const attr = attributePairEvent(e, off, assetBySymbol(sym)?.T);
			e.annotations.push({ code: 'pair_event', attribution: attr.kind, usdc_move_bp: attr.usdc_move_bp, usdt_move_bp: attr.usdt_move_bp, label: attr.kind === 'pair_dislocation' ? 'USDC/USDT pair dislocation' : null });
		}
	}
	groupEpisodes(events);
	events.sort((a, b) => b.start - a.start || a.symbol.localeCompare(b.symbol));
	return { asOf: now, endHour, days, assets, events, commonMode: modes };
}
