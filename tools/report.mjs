// Prints the live table and the events from the fixtures, for a human check against docs/DATA.md.  npm run report
import { createService } from '../src/lib/server/service.js';
import { formatBp } from '../src/lib/peg/format.js';
import { eventTitle } from '../src/lib/peg/api.js';
import { FIXTURE_NOW, createFixtureSource } from '../tests/helpers/fixture-source.js';

// The fixtures' own clock: against the wall clock every reading would be stale
const svc = createService({ source: createFixtureSource(), now: () => FIXTURE_NOW });
const assets = await svc.assets();
const events = await svc.events();
const iso = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
const pad = (s, n) => String(s).padEnd(n);
const num = (v, f = 1) => (v === null || v === undefined ? '-' : v.toFixed(f));

console.log(`Parity report (fixtures)  as of ${iso(assets.as_of)} UTC   rule ${assets.rule.version}: ${assets.rule.calibration}\n`);
console.log([pad('asset', 8), pad('ref', 5), pad('state', 8), pad('gap bp', 8), pad('dev bp', 8), pad('base bp', 8), pad('pools', 6), pad('atpar30', 8), pad('atpar90', 8), pad('p95_30', 7), pad('cover', 6), pad('rank', 5), 'notes'].join(' '));
for (const a of assets.assets) {
	const l = a.live ?? {};
	console.log([pad(a.symbol, 8), pad(a.reference.unit, 5), pad(a.state, 8), pad(formatBp(l.gap_bp), 8), pad(formatBp(l.deviation_bp), 8), pad(formatBp(l.baseline_bp), 8), pad(l.pools ?? '-', 6), pad(num(a.scores.d30.at_par_pct, 1), 8), pad(num(a.scores.d90.at_par_pct, 1), 8), pad(num(a.scores.d30.p95_abs_gap_bp, 1), 7), pad(num(a.scores.d90.coverage, 2), 6), pad(a.scores.rank ?? '-', 5), a.fair?.estimated ? 'est. fair' : ''].join(' '));
}
console.log(`\nUSDC/USDT is one relative pair. Off-chain anchor (CoinGecko): USDC ${formatBp(assets.pair.anchor.usdc_bp)} bp, USDT ${formatBp(assets.pair.anchor.usdt_bp)} bp vs $1`);
console.log(`\nEvents, last ${events.window_days} days: ${events.count}`);
for (const e of events.events) console.log(`  ${iso(e.start)} -> ${iso(e.end)}  ${pad(e.symbol, 7)} ${pad(e.severity, 7)} peak ${formatBp(e.peak_bp)} bp  ${e.hours}h  $${e.usd_volume}  ${e.confidence}${e.episode ? '  ' + e.episode : ''}\n    ${eventTitle(e)}`);
