// Writes the committed fallback snapshot: src/lib/server/snapshot/bundle.json (the raw data of the 97-day window) and live.json (the
// live-table inputs: pools/multi, simple/price, supply), from LIVE data (needs COINGECKO_API_KEY; optional SOLANA_RPC_URL; about 115
// CoinGecko calls). If CoinGecko fails, the server computes the pages from these two files with the same engine, flagged stale.
//   npm run snapshot              live data
//   npm run snapshot -- --fixtures  from tests/fixtures (offline)
// The key is read from the environment and never printed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYMBOLS, allPools } from '../src/lib/peg/registry.js';
import { createGet } from '../src/lib/server/client.js';
import { createLiveSource } from '../src/lib/server/live-source.js';
import { compactBundle } from '../src/lib/server/bundle-snapshot.js';
import { WINDOW, createService } from '../src/lib/server/service.js';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/lib/server/snapshot');
const fixtures = process.argv.includes('--fixtures');
let source;
if (fixtures) source = (await import('../tests/helpers/fixture-source.js')).createFixtureSource();
else {
	const key = process.env.COINGECKO_API_KEY;
	if (!key) {
		console.error('COINGECKO_API_KEY is not set (use --fixtures for an offline snapshot)');
		process.exit(1);
	}
	const get = createGet({ key });
	source = createLiveSource({ get, rpcUrl: process.env.SOLANA_RPC_URL || undefined });
	process.on('exit', () => console.log(`CoinGecko requests sent: ${get.stats.network}`));
}

fs.mkdirSync(out, { recursive: true });
const bundle = await source.loadBundle(SYMBOLS, WINDOW);
// A snapshot with a missing source would be served for weeks: refuse it
if (bundle.degraded?.length) throw new Error(`not writing a snapshot: ${bundle.degraded.join(', ')} failed`);
const live = await source.loadLive();
if (live.degraded?.length) throw new Error(`not writing a snapshot: ${live.degraded.join(', ')} failed`);
const want = new Set(allPools().map((p) => p.address));
// Only the fields the API reads, so the file stays small
const trimmed = {
	fetched_at: Math.floor(Date.now() / 1000),
	poolsMulti: { data: (live.poolsMulti?.data ?? []).filter((d) => want.has(d.attributes?.address)).map((d) => ({ attributes: { address: d.attributes.address, base_token_price_quote_token: d.attributes.base_token_price_quote_token, quote_token_price_base_token: d.attributes.quote_token_price_base_token, reserve_in_usd: d.attributes.reserve_in_usd, volume_usd: { h1: d.attributes.volume_usd?.h1, h24: d.attributes.volume_usd?.h24 } }, relationships: { base_token: { data: { id: d.relationships?.base_token?.data?.id } } } })) },
	simplePrice: live.simplePrice,
	supply: live.supply
};
fs.writeFileSync(path.join(out, 'bundle.json'), JSON.stringify(compactBundle(bundle)));
fs.writeFileSync(path.join(out, 'live.json'), JSON.stringify(trimmed));
console.log('wrote bundle.json and live.json');
// Check: the server can answer from them
const svc = createService({ source: null, snapshot: async (n) => JSON.parse(fs.readFileSync(path.join(out, `${n}.json`), 'utf8')) });
const a = await svc.assets();
console.log(`snapshot answers: ${a.assets.length} assets, ${(await svc.events()).events.length} events, as of ${new Date(a.as_of * 1000).toISOString()}`);
