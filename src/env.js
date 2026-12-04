import { defineEnvVars } from '@sveltejs/kit/env';

// Environment variables, read when the app starts and imported from $app/env/private.
// Both are optional: without a key (or when CoinGecko fails) the server answers from the committed snapshot, flagged stale.
export const variables = defineEnvVars({
	COINGECKO_API_KEY: {
		description: 'CoinGecko Pro API key (Analyst plan or higher). Never logged.',
		schema: (v) => v ?? ''
	},
	SOLANA_RPC_URL: {
		description: 'Solana JSON-RPC endpoint. Defaults to the public mainnet endpoint.',
		schema: (v) => v || 'https://api.mainnet-beta.solana.com'
	}
});
