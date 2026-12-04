// Data notes per asset: what the number can and cannot claim. Codes are stable (the UI translates them); `text` is the English source.
// Sources: docs/DATA.md sections 1, 3.3, 4.1 and 7.

/** @typedef {{ code: string, severity: 'info' | 'caution', text: string }} Note */

/** @type {Note} */
const CALIBRATED = { code: 'calibrated_not_validated', severity: 'info', text: 'The event rule is calibrated on 185 days of hourly data (2026-06-02 to 2026-12-04), not validated: that window was calm and a real USDC/USDT-class depeg is far outside any tested range.' };
/** @type {Note} */
const DEX = { code: 'dex_close_measure', severity: 'info', text: 'Measures DEX pool closes on Solana, not redemption value, not CEX prices, and not the price an arbitrary-size trade would get. A gap of 15 bp on a $0.4M pool is within one trade of noise.' };

/** @type {Record<string, Note[]>} */
const STATIC = {
	USDC: [
		{ code: 'pair_relative', severity: 'caution', text: 'On chain USDC is only measurable against USDT. USDC and USDT are one relative pair (mirror images), not two independent pegs; the gap is a pair basis (USDC trades about 9 bp above USDT).' },
		{ code: 'offchain_anchor', severity: 'info', text: 'USDC’s absolute USD peg cannot be measured on chain. The off-chain CoinGecko USD price is shown beside the pair and is labelled off-chain.' },
		{ code: 'thin_junk_pool', severity: 'info', text: 'The byreal USDC/USDT pool prints junk closes in thin hours; the consensus median and the volume floor ignore them.' }
	],
	USDT: [
		{ code: 'pair_relative', severity: 'caution', text: 'USDT is the mirror image of USDC on the same three pools (USDT priced in USDC). The pair has no absolute anchor on chain.' },
		{ code: 'offchain_anchor', severity: 'info', text: 'USDT’s absolute USD value is the off-chain CoinGecko price shown beside the pair.' }
	],
	PYUSD: [{ code: 'usdc_quoted', severity: 'info', text: 'Measured against USDC at par. If USDC itself depegs, every USDC-quoted stable moves together (common-mode annotation).' }],
	USDe: [
		{ code: 'thin_pools', severity: 'caution', text: 'USDe has no real USDC/USDT pool on Solana: all its pools are thin and only about half of the hours have a usable consensus.' },
		{ code: 'usdg_assumed_par', severity: 'info', text: 'Pools quoted in USDG assume USDG = $1. PYUSD-quoted pools are converted with PYUSD’s own consensus gap.' },
		{ code: 'known_miss_2026_02_10', severity: 'caution', text: 'Known miss: on 2026-02-10 CoinGecko’s daily series had USDe 104 bp away from par while Solana pools moved about 43 bp on $1–2k of daily volume. USDe on Solana is thinly traded: the rule does not catch that episode reliably.' }
	],
	EURC: [
		{ code: 'single_pool', severity: 'caution', text: 'One reliable pool (orca EURC/USDC). Events are single-pool and shown greyed.' },
		{ code: 'fx_reference', severity: 'caution', text: 'The EUR reference is derived from CoinGecko’s BTC/USD and BTC/EUR (trailing 12 h median). EURC cannot be measured better than about 40 bp; the rule uses T = 40 bp and D = 8 h, tuned to a single event.' }
	],
	cbBTC: [{ code: 'btc_reference', severity: 'info', text: 'The BTC reference is CoinGecko’s hourly bitcoin price; its alignment sets the noise floor, so T = 50 bp.' }],
	WBTC: [
		{ code: 'btc_reference', severity: 'info', text: 'The BTC reference is CoinGecko’s hourly bitcoin price; its alignment sets the noise floor, so T = 50 bp.' },
		{ code: 'thin_pools', severity: 'caution', text: 'WBTC (Wormhole) is thin: its gap stdev is about 12 bp against 4 bp for cbBTC. It cannot be measured better than about 12 bp.' }
	],
	JitoSOL: [{ code: 'fair_exact_history', severity: 'info', text: 'Fair rate: exact current rate from the stake pool account; exact daily history from the Jito Kobe API.' }],
	mSOL: [{ code: 'fair_exact_history', severity: 'info', text: 'Fair rate: exact current rate from the Marinade state account; exact daily history from the Marinade API.' }],
	bSOL: [
		{ code: 'fair_estimated_history', severity: 'caution', text: 'Historical fair rate is a back-projection from today’s exact rate at JitoSOL’s trailing 30-day growth: an estimate, about 7 bp off at 90 days. Events use a 7-day baseline, so the slow drift error cancels.' },
		{ code: 'thin_pools', severity: 'caution', text: 'Thin pools: only about 40% of hours have a usable consensus.' }
	],
	JupSOL: [
		{ code: 'fair_estimated_history', severity: 'caution', text: 'Historical fair rate is a back-projection from today’s exact rate at JitoSOL’s trailing 30-day growth: an estimate, about 7 bp off at 90 days. Events use a 7-day baseline, so the slow drift error cancels.' },
		{ code: 'thin_pools', severity: 'caution', text: 'Thin pools: its orca pool is small and wicky; only about half of the hours have a usable consensus.' }
	],
	INF: [
		{ code: 'fair_estimated_history', severity: 'caution', text: 'Historical fair rate is a back-projection from today’s exact rate at JitoSOL’s trailing 30-day growth: an estimate, about 7 bp off at 90 days.' },
		{ code: 'low_confidence', severity: 'caution', text: 'Low confidence: DEX liquidity is tiny because INF trades through Sanctum Infinity itself, which CoinGecko does not index. The manifest pool once printed +454,000 bp (dropped as implausible).' }
	]
};

/**
 * @param {string} symbol
 * @param {{ coverage90?: number | null, fairDegraded?: string | null }} [dyn] computed facts that add notes
 * @returns {Note[]}
 */
export function notesFor(symbol, dyn = {}) {
	/** @type {Note[]} */
	const out = [...(STATIC[symbol] ?? [])];
	if (typeof dyn.coverage90 === 'number' && dyn.coverage90 < 0.3)
		out.push({ code: 'low_coverage', severity: /** @type {const} */ ('caution'), text: `Only ${Math.round(dyn.coverage90 * 100)}% of the last 90 days has a usable consensus, so this asset is not ranked.` });
	if (dyn.fairDegraded === 'chain_read_failed')
		out.unshift({ code: 'fair_unavailable', severity: 'caution', text: 'The on-chain fair value could not be read (Solana RPC did not answer), so there is no reading for this hour. Nothing is guessed.' });
	else if (dyn.fairDegraded === 'history_source_failed')
		out.unshift({ code: 'fair_history_unavailable', severity: 'caution', text: 'The exact fair-value history could not be fetched (Jito or Marinade API did not answer): history is back-projected from today’s exact rate for now, or missing if neither history answered.' });
	out.push(DEX, CALIBRATED);
	return out;
}
