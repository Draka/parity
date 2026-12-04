// Builds an engine Bundle (and the live-table inputs) from the phase 0 captures in tests/fixtures. No network.
// Used by the tests, tools/report.mjs, and the PARITY_FIXTURES=1 dev mode. Never imported by a production build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS, allPools } from '../../src/lib/peg/registry.js';
import { jitoPoints, marinadePoints } from '../../src/lib/peg/fair.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');
const read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

/** unix second the fixtures were captured (the newest pool file's fetch time) */
export const FIXTURE_NOW = 1796350098;

/** @param {string} dir @param {string} address */
function poolFile(dir, address) {
	return `${dir}/ohlcv_${address.slice(0, 8)}_hour.json`;
}

/** Hourly CoinGecko price chunks merged: the June-August range file plus the 90 day file */
const refChunks = (/** @type {string} */ name) => [read(`_refs/${name}_range_0601_0830.json`).prices, read(`_refs/${name}_90d.json`).prices];

/**
 * @param {{ pools?: string[] }} [o] restrict to some pool addresses
 * @returns {import('../../src/lib/peg/engine.js').Bundle}
 */
export function fixtureBundle(o = {}) {
	/** @type {Record<string, number[][]>} */
	const pools = {};
	for (const p of allPools()) {
		if (o.pools && !o.pools.includes(p.address)) continue;
		const f = poolFile(p.fixtureDir, p.address);
		if (fs.existsSync(path.join(ROOT, f))) pools[p.address] = read(f).list;
	}
	const chainFx = read('_chain/accounts_and_supply.json');
	/** @type {Record<string, string>} */
	const accounts = {};
	for (const [k, sym] of [['JitoSOL_pool', 'JitoSOL'], ['bSOL_pool', 'bSOL'], ['JupSOL_pool', 'JupSOL'], ['mSOL_marinade_state', 'mSOL'], ['INF_pool_state', 'INF']]) accounts[sym] = chainFx.accounts[k].data[0];
	/** @type {Record<string, { amount: string, decimals: number }>} */
	const supply = {};
	for (const [sym, v] of Object.entries(chainFx.supply)) supply[sym] = { amount: /** @type {any} */ (v).value.amount, decimals: /** @type {any} */ (v).value.decimals };
	const cg = (/** @type {string} */ n) => read(`${n}/cg_chart_90d.json`).prices;
	return {
		now: FIXTURE_NOW,
		pools,
		refs: { btcUsd: mergeChunks(refChunks('bitcoin_usd')), btcEur: mergeChunks(refChunks('bitcoin_eur')), solUsd: mergeChunks(refChunks('solana_usd')) },
		jito: jitoPoints(read('_lst_history/jito_kobe_stake_pool_stats_daily.json')),
		marinade: marinadePoints(read('_lst_history/marinade_msol_price_by_days_ago.json').rows),
		chain: { fetchedAt: FIXTURE_NOW, slot: chainFx.accounts.JitoSOL_pool.context.slot, accounts, supply },
		offchainUsd: { usdc: cg('USDC'), usdt: cg('USDT') }
	};
}

/** @param {[number, number][][]} chunks */
const mergeChunks = (chunks) => chunks.flat().sort((a, b) => a[0] - b[0]);

/** Live-table inputs captured in the fixtures: pools/multi and simple/price. */
export function fixtureLive() {
	return { poolsMulti: read('_all/pools_multi.json'), simplePrice: read('_refs/simple_price.json') };
}

/** The phase 0 reference output of the rule (docs/DATA.md 3.3). */
export const referenceEvents = () => read('_derived/events_rule_v1.json');

/** A service Source answering from the fixtures (the engine only reads the pools of the requested symbols). @returns {import('../../src/lib/server/service.js').Source} */
export function createFixtureSource() {
	return {
		name: 'fixtures',
		async loadBundle(symbols) {
			const pools = allPools().filter((p) => symbols.some((s) => ASSETS.find((a) => a.symbol === s)?.pools.some((q) => q.address === p.address)));
			return fixtureBundle({ pools: pools.map((p) => p.address) });
		},
		async loadLive() {
			const l = fixtureLive();
			const b = fixtureBundle({ pools: [] });
			return { ...l, supply: b.chain?.supply };
		}
	};
}
