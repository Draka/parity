// Solana JSON-RPC reads: the five fair-rate accounts and the token supplies. Free endpoints; default is the public mainnet one.
import { FAIR_ACCOUNTS, MINTS } from '#lib/peg/registry.js';

export const PUBLIC_RPC = 'https://api.mainnet-beta.solana.com';

/**
 * @param {string} url @param {string} method @param {unknown[]} params @param {typeof fetch} [fetchFn]
 */
export async function rpc(url, method, params, fetchFn = fetch) {
	for (let attempt = 0; ; attempt++) {
		const res = await fetchFn(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
		if (res.status === 429 && attempt < 3) {
			await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
			continue;
		}
		if (!res.ok) throw new Error(`Solana RPC responded ${res.status} for ${method}`);
		const j = await res.json();
		if (j.error) throw new Error(`Solana RPC error for ${method}: ${j.error.message}`);
		return j.result;
	}
}

/**
 * Raw reads for the engine: base64 account data for JitoSOL, bSOL, JupSOL, mSOL and INF, and getTokenSupply for the 12 mints.
 * @param {string} [url] @param {typeof fetch} [fetchFn] @returns {Promise<import('#lib/peg/fair.js').ChainRaw>}
 */
export async function readChain(url = PUBLIC_RPC, fetchFn = fetch) {
	const syms = Object.keys(FAIR_ACCOUNTS);
	const [accts, ...supplies] = await Promise.all([
		rpc(url, 'getMultipleAccounts', [syms.map((s) => /** @type {Record<string, string>} */ (FAIR_ACCOUNTS)[s]), { encoding: 'base64', commitment: 'finalized' }], fetchFn),
		...Object.values(MINTS).map((m) => rpc(url, 'getTokenSupply', [m, { commitment: 'finalized' }], fetchFn))
	]);
	/** @type {Record<string, string>} */
	const accounts = {};
	syms.forEach((s, i) => {
		const a = accts.value[i];
		if (!a) throw new Error(`Solana RPC: account for ${s} not found`);
		accounts[s] = a.data[0];
	});
	/** @type {Record<string, { amount: string, decimals: number }>} */
	const supply = {};
	Object.keys(MINTS).forEach((s, i) => (supply[s] = { amount: supplies[i].value.amount, decimals: supplies[i].value.decimals }));
	return { fetchedAt: Math.floor(Date.now() / 1000), slot: accts.context?.slot, accounts, supply };
}
