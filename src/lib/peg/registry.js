// The 12 assets Parity watches: mints, class, reference unit, reference pools, thresholds and fair-rate sources.
// Every address comes from docs/DATA.md (section 1.1 for pools, section 4 for fair-rate accounts). Pool choice is the product:
// never select pools by liquidity (spoofed pools with absurd reserves exist), only from this hand-picked list.

/** @typedef {'usd' | 'eur' | 'btc' | 'sol'} Unit */
/** @typedef {'usd-stable' | 'eur-stable' | 'btc-wrapper' | 'lst'} AssetClass */
/**
 * @typedef {object} PoolDef
 * @property {string} address
 * @property {string} dex
 * @property {string} partner partner token symbol (volume in token mode is in this unit)
 * @property {string} fetchMint the mint whose price is requested (`token=<mint>`)
 * @property {string} fixtureDir folder under tests/fixtures holding this pool's candles
 */
/**
 * @typedef {object} FairSource
 * @property {'spl-stake-pool' | 'marinade' | 'sanctum-infinity'} kind
 * @property {string} account on-chain account holding the rate
 * @property {'exact' | 'estimate'} history `exact` = real daily history exists; `estimate` = back-projected
 */
/**
 * @typedef {object} AssetDef
 * @property {string} symbol
 * @property {string} name
 * @property {string} mint
 * @property {number} decimals
 * @property {string} coinId CoinGecko coin id (off-chain sanity anchors only, never an input to events)
 * @property {AssetClass} cls
 * @property {string} ref reference unit shown to people: "USDT", "USDC", "EUR", "BTC", "SOL"
 * @property {'relative' | 'par' | 'fx' | 'btc' | 'fair'} refKind
 * @property {number} T event threshold in bp from the asset's own 7-day baseline
 * @property {number} D minimum qualifying hours of one event
 * @property {PoolDef[]} pools
 * @property {FairSource} [fair]
 * @property {string[]} deps assets whose consensus this asset's reference needs (USDe needs PYUSD)
 */

export const MINTS = {
	USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
	USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
	PYUSD: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
	USDe: 'DEkqHyPN7GMRJ5cArtQFAWefqbZb33Hyf6s5iCwjEonT',
	EURC: 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr',
	cbBTC: 'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij',
	WBTC: '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh',
	JitoSOL: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
	mSOL: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
	bSOL: 'bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1',
	JupSOL: 'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v',
	INF: '5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm'
};

/** Fair-rate accounts (docs/DATA.md section 4) */
export const FAIR_ACCOUNTS = {
	JitoSOL: 'Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb',
	bSOL: 'stk9ApL5HeVAwPLr3TLhDXdZS8ptVu7zp6ov8HFDuMi',
	JupSOL: '8VpRhuxa7sUUepdY3kQiTmX9rS5vx4WgaXiAnXq4KCtr',
	mSOL: '8szGkuLTAux9XMgZ2vtY39jVSowEcpBfFfD8hXSEqdGC',
	INF: 'AYhux5gJzCoeoc1PoJ1VxwPDe22RwcvpHviLDD1oCGvW'
};

/** @param {string} symbol @param {string} address @param {string} dex @param {string} partner @param {string} [mintOf] @param {string} [dir] @returns {PoolDef} */
const pool = (symbol, address, dex, partner, mintOf = symbol, dir = mintOf) => ({
	address,
	dex,
	partner,
	fetchMint: /** @type {Record<string,string>} */ (MINTS)[mintOf],
	fixtureDir: dir
});

// The three USDC/USDT pools are priced once, as USDC in USDT. USDT is the mirror image (1/x), see docs/DATA.md 1.4.
const USDC_USDT_POOLS = [
	pool('USDC', 'BZtgQEyS6eXUXicYPHecYQ7PybqodXQMvkjUbP4R8mUU', 'raydium-clmm', 'USDT'),
	pool('USDC', '23XoPQqGw9WMsLoqTu8HMzJLD6RnXsufbKyWPLJywsCT', 'byreal', 'USDT'),
	pool('USDC', '4fuUiYxTQ6QCrdSq9ouBYcTM7bqSwYTSyLueGZLTy4T4', 'orca', 'USDT')
];

/** @type {AssetDef[]} */
export const ASSETS = [
	{
		symbol: 'USDC', name: 'USD Coin', mint: MINTS.USDC, decimals: 6, coinId: 'usd-coin', cls: 'usd-stable',
		ref: 'USDT', refKind: 'relative', T: 15, D: 2, deps: [], pools: USDC_USDT_POOLS
	},
	{
		symbol: 'USDT', name: 'Tether USD', mint: MINTS.USDT, decimals: 6, coinId: 'tether', cls: 'usd-stable',
		ref: 'USDC', refKind: 'relative', T: 15, D: 2, deps: [], pools: USDC_USDT_POOLS
	},
	{
		symbol: 'PYUSD', name: 'PayPal USD', mint: MINTS.PYUSD, decimals: 6, coinId: 'paypal-usd', cls: 'usd-stable',
		ref: 'USDC', refKind: 'par', T: 15, D: 2, deps: [],
		pools: [
			pool('PYUSD', '9tXiuRRw7kbejLhZXtxDxYs2REe43uH2e7k1kocgdM9B', 'orca', 'USDC'),
			pool('PYUSD', 'GVJfHJsvrsWZmVj2JVQ3KyY1n7azyi8Z2FdBPxucUe58', 'manifest', 'USDC')
		]
	},
	{
		symbol: 'USDe', name: 'Ethena USDe', mint: MINTS.USDe, decimals: 9, coinId: 'ethena-usde', cls: 'usd-stable',
		ref: 'USDC', refKind: 'par', T: 15, D: 2, deps: ['PYUSD'],
		pools: [
			pool('USDe', 'FXPopoKVLHeXonysHMEonZZJ4nsUdFqr4RpFuAvLUvFB', 'orca', 'PYUSD'),
			pool('USDe', '2QE3DepmF4kye9Y9Yh6AXEYUarRsoUFGzdoJhAa9BBQ6', 'meteora', 'USDG'),
			pool('USDe', '5p58XYzEUuvceAb4momaQ943rTPLgigdBXtJNdnZTDJ9', 'orca', 'USDG')
		]
	},
	{
		symbol: 'EURC', name: 'Circle EURC', mint: MINTS.EURC, decimals: 6, coinId: 'euro-coin', cls: 'eur-stable',
		ref: 'EUR', refKind: 'fx', T: 40, D: 8, deps: [],
		pools: [pool('EURC', 'ArisQNcbjXPJD7RgPRvysatX3xcfHPTbcTkfD8kDoZ9i', 'orca', 'USDC')]
	},
	{
		symbol: 'cbBTC', name: 'Coinbase Wrapped BTC', mint: MINTS.cbBTC, decimals: 8, coinId: 'coinbase-wrapped-btc', cls: 'btc-wrapper',
		ref: 'BTC', refKind: 'btc', T: 50, D: 2, deps: [],
		pools: [
			pool('cbBTC', 'HxA6SKW5qA4o12fjVgTpXdq2YnZ5Zv1s7SB4FFomsyLM', 'orca', 'USDC'),
			pool('cbBTC', 'CeaZcxBNLpJWtxzt58qQmfMBtJY8pQLvursXTJYGQpbN', 'orca', 'SOL'),
			pool('cbBTC', '7ubS3GccjhQY99AYNKXjNJqnXjaokEdfdV915xnCb96r', 'meteora', 'USDC'),
			pool('cbBTC', 'J2gBtnqvzBkWEeNHKrph5WRckxD1waWhVEjRUrUhGhjc', 'zerofi', 'USDC')
		]
	},
	{
		symbol: 'WBTC', name: 'Wrapped BTC (Wormhole)', mint: MINTS.WBTC, decimals: 8, coinId: 'wrapped-btc-wormhole', cls: 'btc-wrapper',
		ref: 'BTC', refKind: 'btc', T: 50, D: 2, deps: [],
		pools: [
			pool('WBTC', 'B5EwJVDuAauzUEEdwvbuXzbFFgEYnUqqS37TUM1c4PQA', 'orca', 'SOL'),
			pool('WBTC', '4kdxjt8pKEW4qV4ji4HANixwswDJw3Egn8L4x2BEWQqT', 'meteora', 'SOL'),
			pool('WBTC', '55BrDTCLWayM16GwrMEQU57o4PTm6ceF9wavSdNZcEiy', 'orca', 'USDC')
		]
	},
	{
		symbol: 'JitoSOL', name: 'Jito Staked SOL', mint: MINTS.JitoSOL, decimals: 9, coinId: 'jito-staked-sol', cls: 'lst',
		ref: 'SOL', refKind: 'fair', T: 15, D: 2, deps: [],
		fair: { kind: 'spl-stake-pool', account: FAIR_ACCOUNTS.JitoSOL, history: 'exact' },
		pools: [
			pool('JitoSOL', 'Hp53XEtt4S8SvPCXarsLSdGfZBuUr5mMmZmX2DRNXQKp', 'orca', 'SOL'),
			pool('JitoSOL', '2uoKbPEidR7KAMYtY4x7xdkHXWqYib5k4CutJauSL3Mc', 'raydium-clmm', 'SOL'),
			pool('JitoSOL', 'BoeMUkCLHchTD31HdXsbDExuZZfcUppSLpYtV3LZTH6U', 'meteora', 'SOL')
		]
	},
	{
		symbol: 'mSOL', name: 'Marinade Staked SOL', mint: MINTS.mSOL, decimals: 9, coinId: 'msol', cls: 'lst',
		ref: 'SOL', refKind: 'fair', T: 15, D: 2, deps: [],
		fair: { kind: 'marinade', account: FAIR_ACCOUNTS.mSOL, history: 'exact' },
		pools: [
			pool('mSOL', 'HcjZvfeSNJbNkfLD4eEcRBr96AD3w1GpmMppaeRZf7ur', 'meteora', 'SOL'),
			pool('mSOL', '8EzbUfvcRT1Q6RL462ekGkgqbxsPmwC5FMLQZhSPMjJ3', 'raydium-clmm', 'SOL')
		]
	},
	{
		symbol: 'bSOL', name: 'BlazeStake Staked SOL', mint: MINTS.bSOL, decimals: 9, coinId: 'blazestake-staked-sol', cls: 'lst',
		ref: 'SOL', refKind: 'fair', T: 15, D: 2, deps: [],
		fair: { kind: 'spl-stake-pool', account: FAIR_ACCOUNTS.bSOL, history: 'estimate' },
		pools: [
			pool('bSOL', '8phK65jxmTPEN158xLgSr4oZvssw9SyTErpNZj3g7px4', 'orca', 'SOL'),
			pool('bSOL', 'DvWpLaNUPqoCGn4foM6hekAPKqMtADJJbJWhwuMiT6vK', 'meteora', 'SOL')
		]
	},
	{
		symbol: 'JupSOL', name: 'Jupiter Staked SOL', mint: MINTS.JupSOL, decimals: 9, coinId: 'jupiter-staked-sol', cls: 'lst',
		ref: 'SOL', refKind: 'fair', T: 15, D: 2, deps: [],
		fair: { kind: 'spl-stake-pool', account: FAIR_ACCOUNTS.JupSOL, history: 'estimate' },
		pools: [
			pool('JupSOL', 'DtYKbQELgMZ3ihFUrCcCs9gy4djcUuhwgR7UpxVpP2Tg', 'orca', 'SOL'),
			pool('JupSOL', 'bNcdL9Hy85c9qb4hRavAUFtJUiyRPh3u96jerFqZQq6', 'meteora', 'SOL')
		]
	},
	{
		symbol: 'INF', name: 'Sanctum Infinity', mint: MINTS.INF, decimals: 9, coinId: 'socean-staked-sol', cls: 'lst',
		ref: 'SOL', refKind: 'fair', T: 25, D: 2, deps: [],
		fair: { kind: 'sanctum-infinity', account: FAIR_ACCOUNTS.INF, history: 'estimate' },
		pools: [
			pool('INF', '8iibPkw7zbNHMPcihHeBgcL7rDnHteZb2NfvTy8bNm7d', 'meteora', 'SOL'),
			pool('INF', 'GNZEf3uE87tacXe13xKzEUi5ZiZu4avifwQa3vz5ZyPs', 'manifest', 'SOL')
		]
	}
];

export const SYMBOLS = ASSETS.map((a) => a.symbol);

/** @param {string} symbol @returns {AssetDef | undefined} */
export const assetBySymbol = (symbol) => ASSETS.find((a) => a.symbol === symbol);

/** Distinct reference pools (the USDC/USDT trio counts once). @returns {PoolDef[]} */
export function allPools() {
	/** @type {Map<string, PoolDef>} */
	const m = new Map();
	for (const a of ASSETS) for (const p of a.pools) m.set(p.address, p);
	return [...m.values()];
}

/** The assets whose data is needed to compute `symbol` (itself plus its reference dependencies). @param {string} symbol @returns {string[]} */
export function withDeps(symbol) {
	const a = assetBySymbol(symbol);
	return a ? [...a.deps.flatMap(withDeps), symbol] : [];
}

/**
 * Rule v1 constants, 1:1 with tools/probe/rule.mjs RULE_V1.common.
 */
export const RULE = {
	version: 'v1',
	POOL_MIN_USD: 250,
	SOLO_MIN_USD: 1000,
	MIN_QUALIFYING_HOURS: 2,
	MAX_PLAUSIBLE_BP: 1000,
	CLUSTER_GAP_HOURS: 3,
	BASELINE_HOURS: 168,
	BASELINE_MIN_POINTS: 24,
	/** Window the rule was calibrated on (docs/DATA.md 3.3) */
	CALIBRATION: '185 days of hourly data, 2026-06-02 to 2026-12-04'
};

/** Partner token to USD, for converting token-mode volume (which is in the partner's units). Stables count as $1; USDG is assumed $1 (flagged in the notes). */
export const PARTNER_USD = { USDC: 'one', USDT: 'one', PYUSD: 'one', USDG: 'one', SOL: 'solUsd', cbBTC: 'btcUsd', WBTC: 'btcUsd' };
