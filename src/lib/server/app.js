// SvelteKit wiring: validated env, the live source (or the dev fixtures) and the committed snapshot behind one service.
import { COINGECKO_API_KEY, SOLANA_RPC_URL } from '$app/env/private';
import { expandBundle } from './bundle-snapshot.js';
import { createGet } from './client.js';
import { createLiveSource } from './live-source.js';
import { createService } from './service.js';

const dev = import.meta.env.DEV;

// Snapshot files are bundled lazily by Vite: src/lib/server/snapshot/{assets,events,asset-<SYMBOL>}.json
const files = import.meta.glob('./snapshot/*.json', { import: 'default' });
/** @type {import('./service.js').SnapshotLoader} */
const snapshot = async (name) => {
	const load = files[`./snapshot/${name}.json`];
	return load ? load() : null;
};

// Development with PARITY_FIXTURES=1 answers from tests/fixtures. In production the condition is false at build time and the import is dropped.
const fixtures = dev && process.env.PARITY_FIXTURES === '1' ? (await import('./dev-fixtures.js')).fixtureSource() : null;

/** The raw-data snapshot, expanded once. @type {Promise<import('#lib/peg/engine.js').Bundle | null> | null} */
let bundleOnce = null;
const snapshotBundle = () => (bundleOnce ??= snapshot('bundle').then((c) => (c ? expandBundle(c) : null)));

const get = createGet({ key: COINGECKO_API_KEY });
const source = fixtures ?? (COINGECKO_API_KEY ? createLiveSource({ get, rpcUrl: SOLANA_RPC_URL, snapshotBundle }) : null);

export const service = createService({ source, snapshot });
