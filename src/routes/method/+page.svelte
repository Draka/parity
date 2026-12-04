<script>
	import { absPct, duration, num } from '#lib/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { RULE_INFO } from '#lib/peg/api.js';
	import { ASSETS, RULE } from '#lib/peg/registry.js';
	import { groupName, slug } from '#lib/view.js';
	import StateChip from '#lib/ui/StateChip.svelte';

	// Calibration of rule v1 (docs/DATA.md 3.3): events found per minimum duration (D = 1 h / 2 h / 4 h / 8 h) at the lowest tested threshold,
	// and with the published one.
	const calibration = [
		['USDC, USDT', 15, '4 / 0 / 0 / 0', 1, '15 · 2'],
		['PYUSD', 15, '16 / 0 / 0 / 0', 0, '15 · 2'],
		['USDe', 15, '42 / 2 / 1 / 0', 2, '15 · 2'],
		['EURC', 30, '54 / 38 / 25 / 1', 1, '40 · 8'],
		['cbBTC', 40, '2 / 1 / 0 / 0', 0, '50 · 2'],
		['WBTC', 40, '2 / 0 / 0 / 0', 0, '50 · 2'],
		['JitoSOL', 10, '8 / 2 / 0 / 0', 0, '15 · 2'],
		['mSOL', 10, '23 / 11 / 5 / 3', 3, '15 · 2'],
		['bSOL', 10, '5 / 1 / 1 / 0', 1, '15 · 2'],
		['JupSOL', 10, '12 / 2 / 1 / 0', 2, '15 · 2'],
		['INF', 15, '21 / 8 / 0 / 0', 1, '25 · 2']
	];
	// LST fair-value history: where it comes from and how good it is
	const lstSources = [
		{ s: 'JitoSOL', k: 'src_jito', exact: true },
		{ s: 'mSOL', k: 'src_marinade_hist', exact: true },
		{ s: 'bSOL', k: 'src_none', exact: false },
		{ s: 'JupSOL', k: 'src_none', exact: false },
		{ s: 'INF', k: 'src_none', exact: false }
	];
	const sourceText = (/** @type {string} */ k) => ({ src_jito: m.src_jito(), src_marinade_hist: m.src_marinade_hist(), src_none: m.src_none() })[/** @type {'src_none'} */ (k)];
	const classes = ['usd-stable', 'eur-stable', 'btc-wrapper', 'lst'];
</script>

<svelte:head><title>{m.method_title()}</title></svelte:head>

<div class="pagehead"><h1>{m.method_h1()}</h1><p>{m.method_lede()}</p></div>

<div class="prose">
	<h2 id="rule">{m.method_rule_h()}</h2>
	<p>{m.method_rule_p()}</p>
	<ol>
		<li>{m.method_r1({ usd: num(RULE.POOL_MIN_USD), solo: num(RULE.SOLO_MIN_USD), max: RULE.MAX_PLAUSIBLE_BP / 100 })}</li>
		<li>{m.method_r2()}</li>
		<li>{m.method_r3({ hours: RULE.BASELINE_HOURS / 24, min: RULE.BASELINE_MIN_POINTS })}</li>
		<li>{m.method_r4()}</li>
		<li>{m.method_r5({ gap: RULE.CLUSTER_GAP_HOURS })}</li>
	</ol>
	<p>{m.method_conf()}</p>
</div>

<section class="sheet" style="padding:14px 8px 6px;margin-top:20px;overflow-x:auto" aria-label={m.method_thresholds()}>
	<table class="evtable">
		<thead><tr><th>{m.col_asset()}</th><th>{m.col_class()}</th><th>{m.col_measured_against()}</th><th class="r">{m.threshold()}</th><th class="r">{m.min_hours()}</th></tr></thead>
		<tbody>
			{#each ASSETS as a (a.symbol)}
				<tr><td><a href="/asset/{slug(a.symbol)}"><b>{a.symbol}</b></a></td><td>{groupName(a.cls)}</td><td>{a.ref}</td><td class="r">{absPct(a.T / 100)}</td><td class="r">{duration(a.D)}</td></tr>
			{/each}
		</tbody>
	</table>
</section>

<div class="prose">
	<h2 id="calibration">{m.method_cal_h()}</h2>
	<p><b>{RULE_INFO.calibration}</b> {m.method_cal_p({ window: RULE.CALIBRATION })}</p>
</div>
<section class="sheet" style="padding:14px 8px 6px;margin-top:16px;overflow-x:auto" aria-label={m.method_cal_h()}>
	<table class="evtable">
		<thead><tr><th>{m.col_asset()}</th><th class="r">{m.cal_lowest()}</th><th class="r">{m.cal_found()}</th><th class="r">{m.cal_events()}</th><th class="r">{m.cal_published()}</th></tr></thead>
		<tbody>
			{#each calibration as c (c[0])}
				<tr><td><b>{c[0]}</b></td><td class="r">{absPct(Number(c[1]) / 100)}</td><td class="r">{c[2]}</td><td class="r">{c[3]}</td><td class="r">{c[4]}</td></tr>
			{/each}
		</tbody>
	</table>
	<p class="muted" style="font-size:0.75rem;padding:8px 12px 10px">{m.cal_note()}</p>
</section>

<div class="prose">
	<h2 id="scale">{m.method_scale_h()}</h2>
	<p>{m.method_scale_p()}</p>
	<ul style="list-style:none;padding:0;display:grid;gap:8px;margin-top:14px">
		<li><StateChip state="par" /> {m.zone_par()}</li><li><StateChip state="drift" /> {m.zone_drift()}</li><li><StateChip state="strain" /> {m.zone_strain()}</li><li><StateChip state="break" /> {m.zone_break()}</li>
	</ul>
	<p>{m.method_scale_p2()} {m.zones_legend()}</p>

	<h2 id="at-par">{m.method_stab_h()}</h2>
	<p>{m.method_score_p1()}</p>
	<p>{m.method_score_p2()}</p>

	<h2 id="pair">{m.method_pair_h()}</h2>
	<p>{m.method_pair_p1()}</p>
	<p>{m.method_pair_p2()}</p>

	<h2 id="btc">{m.method_btc_h()}</h2>
	<p>{m.method_btc_p1()}</p>
	<p>{m.method_btc_p2()}</p>

	<h2 id="lst">{m.method_lst_h()}</h2>
	<p>{m.method_lst_p()}</p>
</div>
<section class="sheet" style="padding:14px 8px 6px;margin-top:16px;overflow-x:auto" aria-label={m.method_lst_h()}>
	<table class="evtable">
		<thead><tr><th>{m.col_asset()}</th><th>{m.history()}</th><th>{m.read_from()}</th></tr></thead>
		<tbody>
			{#each lstSources as l (l.s)}
				<tr><td><a href="/asset/{slug(l.s)}"><b>{l.s}</b></a></td><td>{l.exact ? m.hist_exact_short() : m.hist_est_short()}</td><td>{sourceText(l.k)}</td></tr>
			{/each}
		</tbody>
	</table>
	<table class="evtable" style="margin-top:14px">
		<thead><tr><th>{m.err_band_h()}</th><th class="r">{m.err_mean()}</th><th class="r">{m.err_max()}</th></tr></thead>
		<tbody>
			<tr><td>{m.err_30()}</td><td class="r">1.1 bp</td><td class="r">2.4 bp</td></tr>
			<tr><td>{m.err_90()}</td><td class="r">3.0 bp</td><td class="r">7.0 bp</td></tr>
			<tr><td>{m.err_190()}</td><td class="r">9.9 bp</td><td class="r">29.4 bp</td></tr>
		</tbody>
	</table>
	<p class="muted" style="font-size:0.75rem;padding:8px 12px 10px">{m.err_note()}</p>
</section>

<div class="prose">
	<h2 id="misses">{m.method_miss_h()}</h2>
	<p>{m.method_miss_p()}</p>
	<ul>
		<li><b>{m.miss_usde_t()}</b> {m.miss_usde_p()}</li>
		<li><b>{m.miss_cbbtc_t()}</b> {m.miss_cbbtc_p()}</li>
		<li><b>{m.miss_msol_t()}</b> {m.miss_msol_p()}</li>
	</ul>

	<h2 id="limits">{m.method_cant_h()}</h2>
	<ul>
		<li>{m.cant_1()}</li><li>{m.cant_2()}</li><li>{m.cant_3()}</li><li>{m.cant_4()}</li><li>{m.cant_5()}</li><li>{m.cant_6()}</li><li>{m.cant_7()}</li>
	</ul>

	<h2 id="attribution">{m.method_attr_h()}</h2>
	<p>{m.attribution_long()}</p>
	<p>{m.method_feeds()} <a href="/feed.json">/feed.json</a>, <a href="/feed.xml">/feed.xml</a>, <a href="/api/assets">/api/assets</a>, <a href="/api/events">/api/events</a>.</p>
</div>
