// Writes the committed fallback snapshot: src/lib/server/snapshot/{assets,events,asset-<SYMBOL>}.json, from LIVE data
// plus bundle.json, the raw data (needs COINGECKO_API_KEY; optional SOLANA_RPC_URL; about 115 CoinGecko calls). The server serves these, flagged stale, if CoinGecko fails.
//   npm run snapshot              live data
//   npm run snapshot -- --fixtures  from tests/fixtures (offline; stamped source "fixtures")
// The key is read from the environment and never printed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYMBOLS } from '../src/lib/peg/registry.js';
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

// No snapshot loader and no deadline: a failure must stop the script, never write a stale file
const svc = createService({ source, deadlineMs: 5 * 60_000 });
fs.mkdirSync(out, { recursive: true });
const write = (name, body) => {
	if (body.stale) throw new Error(`${name} came back stale`);
	fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(body));
	console.log(`wrote ${name}.json (${(JSON.stringify(body).length / 1024).toFixed(0)} KB)`);
};
// The raw data behind them: the live source starts from this on a cold start and fetches only the hours after `now`
const bundle = compactBundle(await source.loadBundle(SYMBOLS, WINDOW));
fs.writeFileSync(path.join(out, 'bundle.json'), JSON.stringify(bundle));
console.log(`wrote bundle.json (${(JSON.stringify(bundle).length / 1024).toFixed(0)} KB)`);
write('assets', await svc.assets());
write('events', await svc.events());
for (const s of SYMBOLS) write(`asset-${s}`, await svc.asset(s));
