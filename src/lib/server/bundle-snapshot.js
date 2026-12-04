// The committed raw-data snapshot (src/lib/server/snapshot/bundle.json): everything the engine needs for the 97-day window, compacted.
// A cold start reads it and asks CoinGecko only for the hours after `now` (see live-source.js), instead of a full 111-call backfill.
// Plain functions, no SvelteKit imports: tools/snapshot.mjs writes it, server/app.js reads it.

/** @param {import('#lib/peg/engine.js').Bundle} b */
export function compactBundle(b) {
	return {
		v: 1,
		now: b.now,
		// [ts, close, volume]: the engine reads nothing else from a candle
		pools: Object.fromEntries(Object.entries(b.pools).map(([a, list]) => [a, list.map((c) => [c[0], c[4], c[5]]).sort((x, y) => x[0] - y[0])])),
		refs: b.refs,
		jito: b.jito,
		marinade: b.marinade,
		chain: b.chain,
		offchainUsd: b.offchainUsd
	};
}

/** @param {any} c a compact bundle @returns {import('#lib/peg/engine.js').Bundle} */
export function expandBundle(c) {
	return {
		now: c.now,
		pools: Object.fromEntries(Object.entries(c.pools).map(([a, list]) => [a, /** @type {number[][]} */ (list).map((k) => [k[0], k[1], k[1], k[1], k[1], k[2]])])),
		refs: c.refs,
		jito: c.jito,
		marinade: c.marinade,
		chain: c.chain,
		offchainUsd: c.offchainUsd
	};
}
