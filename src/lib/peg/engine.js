// The engine: raw data bundle in, per-asset hourly series, events, live gap, scores and notes out. Pure and deterministic:
// the same bundle gives the same events, so events do not flicker between deployments.
import { ASSETS, RULE, assetBySymbol, withDeps } from './registry.js';
import { buildFairModel, decodeFairNow, estimateBand } from './fair.js';
import { DAY, H, hourOf, median, round } from './math.js';
import { notesFor } from './notes.js';
import { attributePairEvent, btcCommonMode, commonMode, overlapsCommonMode } from './pair.js';
import { eurUsd, hourMap, ref, refClose } from './refs.js';
import { analyze, consensus, nearMisses, severity } from './rule.js';
import { buildRows, candleMap } from './series.js';
import { atParScore, rankAtPar } from './score.js';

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
 * @property {string[]} [degraded] free sources that failed this time ('jito', 'marinade', 'rpc'): only the fields that need them are missing
 */

/**
 * @typedef {import('./rule.js').PegEvent & { id: string, symbol: string, severity: 'minor' | 'depeg' | 'major', T: number, estimated: boolean, episode: string | null, annotations: { code: string, [k: string]: any }[] }} AssetEvent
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
 * An asset that cannot be measured this time (an LST whose on-chain fair value or history could not be read): no reading, no scores,
 * no events, and a note that says why. Never a guess. @param {import('./registry.js').AssetDef} asset @param {string} why
 */
function unmeasured(asset, why) {
	return {
		symbol: asset.symbol,
		rows: [],
		events: [],
		misses: [],
		ref_usd: null,
		live: null,
		state: 'unknown',
		scores: null,
		fair: null,
		notes: notesFor(asset.symbol, { fairDegraded: why }),
		model: null
	};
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

	// Fair-rate models. Exact history first (JitoSOL from Jito Kobe, mSOL from Marinade); the back-projection of the others uses the
	// trailing growth of JitoSOL (mSOL if the Jito history is missing). Without the on-chain read there is no fair value at all, and
	// those LSTs are reported with no reading rather than guessed.
	const now_ = bundle.chain ? decodeFairNow(bundle.chain) : null;
	/** @type {Record<string, import('./fair.js').FairModel>} */
	const fair = {};
	/** @type {Record<string, string>} why an LST has no fair model, or an estimated one where history should be exact */
	const fairWhy = {};
	if (now_) {
		/** @type {Record<string, [number, number][] | undefined>} */
		const exact = { JitoSOL: bundle.jito, mSOL: bundle.marinade };
		for (const s of ['JitoSOL', 'mSOL']) if (exact[s]?.length) fair[s] = buildFairModel({ exact: /** @type {[number, number][]} */ (exact[s]), rateNow: now_[s].rate, now: now_[s].at, jito: null });
		const growthFrom = fair.JitoSOL ?? fair.mSOL ?? null;
		for (const s of ['JitoSOL', 'mSOL', 'bSOL', 'JupSOL', 'INF']) {
			if (fair[s]) continue;
			if (growthFrom) {
				fair[s] = buildFairModel({ exact: null, rateNow: now_[s].rate, now: now_[s].at, jito: growthFrom });
				if (s === 'JitoSOL' || s === 'mSOL') fairWhy[s] = 'history_source_failed';
			} else fairWhy[s] = 'history_source_failed';
		}
	} else for (const s of ['JitoSOL', 'mSOL', 'bSOL', 'JupSOL', 'INF']) fairWhy[s] = 'chain_read_failed';

	/** @type {Map<number, number>} */
	let pyusdGap = new Map();
	/** @type {Record<string, any>} */
	const assets = {};
	/** @type {Record<string, Map<number, number>>} */
	const devByAsset = {};
	/** @type {Record<string, Map<number, number>>} deviation of the hours that qualified (pools agreeing), for the BTC reference check */
	const flaggedByAsset = {};
	for (const asset of ASSETS.filter((a) => want.includes(a.symbol))) {
		if (asset.cls === 'lst' && !fair[asset.symbol]) {
			assets[asset.symbol] = unmeasured(asset, fairWhy[asset.symbol] ?? 'chain_read_failed');
			continue;
		}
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
			.map((e) => ({ ...e, id: `${asset.symbol}-${e.start}`, symbol: asset.symbol, severity: severity(e.peak_bp, asset.T), T: asset.T, estimated: !!model?.estimated, episode: null, annotations: [] }));
		const misses = nearMisses(rows, res, asset, { asOfHour: endHour })
			.filter((m) => m.end > shownFrom)
			.map((m) => ({ ...m, id: `${asset.symbol}-nm-${m.start}`, symbol: asset.symbol, T: asset.T }));
		devByAsset[asset.symbol] = new Map(shown.filter((h) => h.dev !== null).map((h) => [h.t, /** @type {number} */ (h.dev)]));
		flaggedByAsset[asset.symbol] = new Map(shown.filter((h) => h.flagged).map((h) => [h.t, /** @type {number} */ (h.dev)]));

		// Live gap: the latest consensus (the current partial hour when it has one). LSTs use today's exact on-chain rate. The BTC wrappers
		// never have an open-hour consensus (their reference is read at the close, series.js), so theirs is the latest published close.
		const latestHour = res.partial ? { t: res.partial.t, partial: true } : last ? { t: last.t, partial: last.t >= endHour } : null;
		const liveCons = latestHour ? cons.find((c) => c.t === latestHour.t) : null;
		/** @type {any} */
		let live = null;
		if (liveCons && latestHour) {
			const g = model ? (median(liveCons.el.map((i) => /** @type {number} */ (i.p))) / model.rateNow - 1) * 1e4 : liveCons.g;
			const base = res.partial ? res.partial.base : res.baselineNow;
			const dev = base === null || base === undefined ? null : g - base;
			// The reading is as fresh as the hour's CLOSE (start + 1 h) for a complete hour, and as the fetch for the open hour. The
			// service re-ages it when it answers, so a cached or saved result never claims to be fresher than it is.
			const readAt = latestHour.partial ? now : liveCons.t + H;
			live = {
				t: liveCons.t,
				partial: latestHour.partial,
				read_at: readAt,
				age_hours: round(Math.max(0, now - readAt) / H, 2),
				gap_bp: round(g, 1),
				baseline_bp: base === null || base === undefined ? null : round(base, 1),
				deviation_bp: dev === null ? null : round(dev, 1),
				pools: liveCons.el.length,
				pools_listed: asset.pools.length,
				usd_volume: Math.round(liveCons.v),
				fair_rate: model ? model.rateNow : null,
				reference_suspect: false
			};
		}
		// "event" only with an event (D qualifying hours) open. A flagged open hour, or a complete hour past T from its normal, is "watch".
		const ongoing = events.some((e) => e.ongoing);
		const past = live && live.deviation_bp !== null && Math.abs(live.deviation_bp) >= asset.T;
		const state = !live ? 'unknown' : ongoing ? 'event' : res.partial?.flagged || past ? 'watch' : 'normal';
		const s30 = atParScore(res.hours, { days: 30, endHour });
		const s90 = atParScore(res.hours, { days: 90, endHour });
		assets[asset.symbol] = {
			symbol: asset.symbol,
			rows: shown,
			events,
			misses,
			// USD value of one reference unit (null for the dollar): converts values already fetched, nothing more. For the BTC wrappers it
			// is the bitcoin price at the close the live gap was read at, so the market price and the reference shown are from one moment.
			ref_usd: (() => {
				const at = asset.ref === 'BTC' && live && !live.partial ? live.t + H : endHour;
				const v = asset.ref === 'SOL' ? ref(refs, 'solUsd', at) : asset.ref === 'BTC' ? (at === endHour ? ref(refs, 'btcUsd', at) : refClose(refs, 'btcUsd', at)) : asset.ref === 'EUR' ? eurUsd(refs, at) : null;
				return v !== null && Number.isFinite(v) ? v : null;
			})(),
			live,
			state,
			scores: { d30: s30, d90: s90, rank: /** @type {number | null} */ (null), estimated: !!model?.estimated },
			fair: model && { kind: model.kind, estimated: model.estimated, rate_now: model.rateNow, read_at: model.now, growth_per_year: model.growth ?? null, error_band: model.estimated ? estimateBand(days) : null, degraded: fairWhy[asset.symbol] ?? null },
			notes: notesFor(asset.symbol, { coverage90: s90.coverage, fairDegraded: fairWhy[asset.symbol] ?? null }),
			model
		};
	}

	const ranks = rankAtPar(Object.values(assets).filter((a) => a.scores).map((a) => ({ symbol: a.symbol, s30: a.scores.d30 })));
	for (const a of Object.values(assets)) if (a.scores) a.scores.rank = ranks.get(a.symbol) ?? null;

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
	// BTC reference check: cbBTC and WBTC (two custodians, two sets of pools) qualifying in the same hour, the same way, by a similar
	// amount point at the bitcoin reference they share, not at the wrappers. Their events are annotated; a live reading in such an hour
	// is not "watch" but carries `reference_suspect`.
	const btcModes = btcCommonMode(flaggedByAsset, assetBySymbol('cbBTC')?.T ?? 50);
	for (const sym of ['cbBTC', 'WBTC']) {
		const a = assets[sym];
		if (!a) continue;
		overlapsCommonMode(a.events, btcModes).forEach((hit, i) => hit && a.events[i].annotations.push({ code: 'btc_reference_suspect', text: 'cbBTC and WBTC moved the same way by a similar amount in the same hours: the bitcoin reference they share may be the one that is off.' }));
		if (a.live) {
			const lt = a.live.t;
			const suspect = !a.live.partial && btcModes.some((r) => lt >= r.start && lt < r.end);
			a.live.reference_suspect = suspect;
			if (suspect && a.state === 'watch') a.state = 'normal';
		}
	}
	groupEpisodes(events);
	events.sort((a, b) => b.start - a.start || a.symbol.localeCompare(b.symbol));
	return { asOf: now, endHour, days, assets, events, commonMode: modes, btcCommonMode: btcModes, degraded: bundle.degraded ?? [] };
}
