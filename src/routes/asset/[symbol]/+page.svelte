<script>
	import { ChevronRight } from '@lucide/svelte';
	import { page } from '$app/state';
	import FairChart from '#lib/charts/FairChart.svelte';
	import GapChart from '#lib/charts/GapChart.svelte';
	import { absPct, bp as fmtBp, clock, day, dollars, duration, fixed, gap as fmtGap, num, priceInRef, short, usd as fmtUsd, when, whenShort } from '#lib/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pl } from '#lib/phrase.js';
	import { ASSETS, assetBySymbol } from '#lib/peg/registry.js';
	import { dirWord, groupName, measuredAgainst, missText, refPhrase, slug, stateOf } from '#lib/view.js';
	import Est from '#lib/ui/Est.svelte';
	import Seg from '#lib/ui/Seg.svelte';
	import StateChip from '#lib/ui/StateChip.svelte';
	import TierChip from '#lib/ui/TierChip.svelte';
	import Token from '#lib/ui/Token.svelte';
	import Embed from '#lib/ui/EmbedPanel.svelte';

	let { data } = $props();
	const a = $derived(data.asset);
	const def = $derived(/** @type {NonNullable<ReturnType<typeof assetBySymbol>>} */ (assetBySymbol(a.symbol)));
	const st = $derived(stateOf(a));
	const live = $derived(a.live);
	const pct = $derived(live ? live.gap_bp / 100 : null);
	const range = $derived(['7', '30', '90'].includes(page.url.searchParams.get('range') ?? '') ? Number(page.url.searchParams.get('range')) : 30);
	const scale = $derived(page.url.searchParams.get('scale') === 'linear' ? 'linear' : 'zoned');
	const link = (/** @type {Record<string, string>} */ o) => {
		const u = new URL(page.url.href);
		for (const [k, v] of Object.entries(o)) (k === 'range' && v === '30') || (k === 'scale' && v === 'zoned') ? u.searchParams.delete(k) : u.searchParams.set(k, v);
		return u.pathname + u.search;
	};
	const est = $derived(!!a.fair?.estimated);
	const isLst = $derived(a.class === 'lst');
	const pair = $derived(a.symbol === 'USDC' || a.symbol === 'USDT');
	const price = $derived(a.price);
	const events = $derived(a.events);
	const misses = $derived(a.near_misses);
	const readAt = $derived(a.fair?.read_at ?? a.as_of);
	// Events and near misses together, newest first
	const history = $derived(
		[...events.map((/** @type {any} */ e) => ({ kind: 'event', t: e.start, e })), ...misses.map((/** @type {any} */ x) => ({ kind: 'miss', t: x.start, x }))].sort((p, q) => q.t - p.t)
	);
	const src = $derived(
		def.fair?.kind === 'marinade' ? m.src_marinade() : def.fair?.kind === 'sanctum-infinity' ? m.src_sanctum() : m.src_stake_pool({ name: a.symbol === 'JitoSOL' ? 'Jito' : a.symbol === 'bSOL' ? 'BlazeStake' : 'Jupiter' })
	);
	const explorer = (/** @type {string} */ addr) => `https://solscan.io/account/${addr}`;
	const dexName = (/** @type {string} */ d) => ({ orca: 'Orca Whirlpool', 'raydium-clmm': 'Raydium CLMM', meteora: 'Meteora', byreal: 'Byreal', manifest: 'Manifest', zerofi: 'ZeroFi', humidifi: 'HumidiFi' })[d] ?? d;
	const partnerOf = (/** @type {string} */ symbol, /** @type {string} */ partner) => (symbol === 'USDT' ? `USDT / ${partner === 'USDT' ? 'USDC' : partner}` : `${symbol} / ${partner}`);
	const usdValue = (/** @type {number | null} */ v, /** @type {number | undefined} */ d = undefined) => (v === null ? '—' : dollars(v, d));
	const totalLiq = $derived(a.pools.reduce((/** @type {number} */ s, /** @type {any} */ p) => s + (p.liquidity_usd ?? 0), 0));
</script>

<svelte:head><title>{m.asset_title({ name: a.symbol, ref: refPhrase(a.symbol) })}</title></svelte:head>

<nav class="crumbs" aria-label={m.crumbs()}><a href="/">{m.crumb_all()}</a><ChevronRight size={13} /><span>{groupName(a.class)}</span></nav>
<div class="asset-grid">
	<div>
		<div class="ahead">
			<Token symbol={a.symbol} />
			<div>
				<h1 style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">{a.symbol}<StateChip state={st} label={st === 'stale' && live ? `${m.state_stale()} ${duration(live.age_hours)}` : undefined} /></h1>
				<div class="sub">{a.name} · {m.measured_against_sentence({ ref: measuredAgainst(a, fixed) })}{#if est} <Est />{/if}</div>
			</div>
		</div>

		{#if live}
			<div class="statement">
				<span class="big gap" style:color={st === 'stale' ? 'var(--color-stale)' : undefined}>{fmtGap(pct)}</span>
				<span class="words">{Math.abs(live.gap_bp) < 0.5 ? m.at_par_of() : dirWord({ symbol: a.symbol, direction: live.gap_bp < 0 ? 'below' : 'above' })} {refPhrase(a.symbol)}{#if pair}<span class="muted" style="font-weight:400;font-size:0.9375rem;margin-left:8px">{m.pair_tag()}</span>{/if}</span>
				<span class="bp">{fmtBp(live.gap_bp, 0)}{#if est} <Est />{/if}</span>
			</div>
			<p class="asof">
				{#if live.partial}{m.asof_partial({ when: `${when(live.t)}` })}{:else}{m.asof_hour({ when: when(live.t) })}{/if}
				{#if live.baseline_bp !== null} · {m.its_normal({ gap: fmtGap(live.baseline_bp / 100) })}{/if}
				· {m.gap_def()}
			</p>
		{:else}
			<div class="statement"><span class="big gap" style="color:var(--color-stale)">—</span><span class="words">{m.no_reading()}</span></div>
			<p class="asof">{m.no_reading_why()}</p>
		{/if}

		<!-- The equation: market vs reference, every term with its source -->
		{#if price}
			<div class="equation" role="group" aria-label={m.equation_aria()}>
				{#if isLst}
					<div class="term"><b>{usdValue(price.usd)}</b><span>{m.market_price()}</span><em>{m.median_close({ pools: pl('pools_n', live.pools) })}</em></div>
					<div class="op">{m.vs()}</div>
					<div class="term"><b>{usdValue(price.fair_usd)}</b><span>{m.fair_value()}</span><em>{m.per_token({ symbol: a.symbol })}</em></div>
					<div class="op">=</div>
					<div class="term ref"><b>{fixed(price.fair_in_ref, 5)} SOL</b><span>{m.redeemable({ symbol: a.symbol })}</span><em>{src}, {m.read_at({ when: clock(readAt) })}</em></div>
					<div class="op" style="background:var(--color-sunken)">×</div>
					<div class="term ref"><b>{usdValue(price.ref_usd)}</b><span>{m.sol_price()}</span><em>CoinGecko</em></div>
				{:else if def.refKind === 'fx'}
					<div class="term"><b>{usdValue(price.usd, 4)}</b><span>{m.market_price_of({ symbol: a.symbol })}</span><em>{m.median_close({ pools: pl('pools_n', live.pools) })}</em></div>
					<div class="op">{m.vs()}</div>
					<div class="term ref"><b>€1 = {usdValue(price.ref_usd, 4)}</b><span>{m.reference()}</span><em>{m.eur_source()}</em></div>
				{:else if def.refKind === 'btc'}
					<div class="term"><b>{usdValue(price.usd)}</b><span>{m.market_price_of({ symbol: a.symbol })}</span><em>{m.median_close({ pools: pl('pools_n', live.pools) })}</em></div>
					<div class="op">{m.vs()}</div>
					<div class="term ref"><b>1 BTC = {usdValue(price.ref_usd)}</b><span>{m.reference()}</span><em>{m.btc_source()}</em></div>
				{:else}
					<div class="term"><b>{fixed(price.in_ref, 4)} {price.unit}</b><span>{m.market_price_of({ symbol: a.symbol })}</span><em>{m.median_close({ pools: pl('pools_n', live.pools) })}</em></div>
					<div class="op">{m.vs()}</div>
					<div class="term ref"><b>1 {price.unit}</b><span>{m.reference()}</span><em>{pair ? m.pair_ref() : m.par()}</em></div>
				{/if}
			</div>
			{#if pair && a.pair}
				<p class="asof" style="margin-top:10px">{m.pair_note({ symbol: a.symbol, ref: a.reference.unit })} <b>{m.pair_offchain({ usdc: a.pair.usdc_usd ? fixed(a.pair.usdc_usd, 4) : '—', usdt: a.pair.usdt_usd ? fixed(a.pair.usdt_usd, 4) : '—' })}</b></p>
			{:else if a.symbol === 'USDe'}
				<p class="asof" style="margin-top:10px">{m.usde_note()}</p>
			{:else if a.symbol === 'EURC' && a.anchor}
				<p class="asof" style="margin-top:10px">{m.eurc_anchor({ value: fixed(a.anchor.value, 4) })}</p>
			{:else if !isLst && def.refKind === 'par'}
				<p class="asof" style="margin-top:10px">{m.usdc_quoted_note()}</p>
			{/if}
		{/if}

		<section class="sheet chartsheet" aria-labelledby="g-h">
			<div class="chartbar">
				<div><h2 id="g-h">{m.gap_to({ ref: pair ? a.reference.unit : isLst ? m.ref_fair_cap().toLowerCase() : refPhrase(a.symbol) })}</h2><p>{m.gap_chart_sub({ days: range })}</p></div>
				<div class="ctl">
					<Seg label={m.range()} value={String(range)} items={[7, 30, 90].map((d) => ({ value: String(d), label: m.range_days({ n: d }), href: link({ range: String(d) }) }))} />
					<Seg label={m.scale()} value={scale} items={[{ value: 'zoned', label: m.scale_zoned(), href: link({ scale: 'zoned' }) }, { value: 'linear', label: m.scale_linear(), href: link({ scale: 'linear' }) }]} />
				</div>
			</div>
			{#if a.series.length}
				<GapChart rows={a.series} {events} {misses} threshold={a.threshold_bp} days={range} {scale} estimated={est} name={a.symbol} reference={refPhrase(a.symbol)} />
			{:else}
				<p class="quiet">{m.no_series()}</p>
			{/if}
		</section>

		{#if isLst && a.series.length}
			<section class="sheet chartsheet" aria-labelledby="f-h">
				<div class="chartbar">
					<div><h2 id="f-h">{m.fair_chart_title()}</h2><p>{est ? m.fair_chart_sub_est({ mean: a.fair.error_band?.mean_bp, max: a.fair.error_band?.max_bp }) : m.fair_chart_sub_exact()}</p></div>
				</div>
				<FairChart rows={a.series.filter((/** @type {any} */ r) => r.fair)} days={range} estimated={est} name={a.symbol} {readAt} />
			</section>
		{/if}

		<div class="section-head" style="margin-top:44px">
			<div><h2>{m.events_and_misses()}</h2><p>{pl('events_summary', events.length, { days: a.window.days })} {pl('misses_summary', a.near_misses_count)}</p></div>
		</div>
		<section class="sheet" style="padding:14px 8px 6px">
			{#if history.length}
				<table class="evtable">
					<thead><tr><th>{m.col_when()}</th><th>{m.col_what()}</th><th class="r">{m.col_peak()}</th><th class="r hide-s">{m.col_hours()}</th><th>{m.col_verdict()}</th></tr></thead>
					<tbody>
						{#each history as h (h.kind + h.t)}
							{#if h.kind === 'event'}
								{@const e = h.e}
								<tr id={e.id} class:greyed={e.confidence === 'single_pool'}>
									<td class="nowrap"><b>{whenShort(e.start)}</b> UTC</td>
									<td>{dirWord(e)} {refPhrase(a.symbol)} · {e.confidence === 'single_pool' ? m.event_one_pool() : pl('event_pools', e.max_pools)} · {m.traded({ usd: fmtUsd(e.usd_volume) })}{#each e.annotations as an}{#if an.code === 'pair_event' && an.label}{' · '}{m.pair_dislocation()}{:else if an.code === 'lst_episode'}{' · '}{m.lst_episode({ assets: an.assets.join(', ') })}{:else if an.code === 'usd_anchor_suspect'}{' · '}{m.anchor_suspect()}{/if}{/each}</td>
									<td class="r gap">{fmtGap(e.peak_bp / 100)}</td><td class="r hide-s">{e.hours}</td>
									<td><TierChip tier={e.severity} greyed={e.confidence === 'single_pool'} /></td>
								</tr>
							{:else}
								{@const x = h.x}
								<tr>
									<td class="nowrap">{whenShort(x.start)} UTC</td><td>{missText(x)}</td><td class="r gap">{fmtGap(x.peak_bp / 100)}</td><td class="r hide-s">{x.hours}</td>
									<td class="muted">{m.not_counted()}</td>
								</tr>
							{/if}
						{/each}
					</tbody>
				</table>
				{#if a.near_misses_count > misses.length}<p class="muted" style="font-size:0.75rem;padding:8px 12px 10px">{m.misses_capped({ shown: misses.length, total: a.near_misses_count })}</p>{/if}
			{:else}
				<p class="quiet">{m.no_events({ days: a.window.days })}</p>
			{/if}
		</section>
	</div>

	<aside class="side">
		<section class="sheet panel" aria-labelledby="m-h">
			<h2 id="m-h">{m.how_measured()}</h2>
			<dl>
				<dt>{m.reference()}</dt><dd>{isLst ? m.sol_redeemable({ symbol: a.symbol }) : measuredAgainst(a, fixed)}</dd>
				{#if isLst && def.fair}
					<dt>{m.read_from()}</dt><dd>{src} <a class="mono" href={explorer(def.fair.account)} target="_blank" rel="noopener">{short(def.fair.account)}</a></dd>
					<dt>{m.last_read()}</dt><dd>{clock(readAt)} <span class="muted">{m.fair_read_note()}</span></dd>
					<dt>{m.history()}</dt>
					<dd>
						{#if est}{m.hist_estimated({ mean: a.fair.error_band?.mean_bp, max: a.fair.error_band?.max_bp })} <Est />{:else}{def.fair.kind === 'marinade' ? m.hist_exact_marinade() : m.hist_exact_jito()}{/if}
					</dd>
				{:else}
					<dt>{m.market_price()}</dt><dd>{m.market_price_how()}</dd>
				{/if}
				<dt>{m.gap_word()}</dt><dd>{isLst ? m.gap_formula_fair() : m.gap_formula({ ref: a.reference.unit })}</dd>
				<dt>{m.threshold()}</dt><dd>{m.threshold_value({ pct: absPct(a.threshold_bp / 100), hours: a.min_hours })}</dd>
				<dt>{m.mint()}</dt><dd><a class="mono" href={explorer(a.mint)} target="_blank" rel="noopener">{short(a.mint)}</a></dd>
			</dl>
		</section>
		<section class="sheet panel" aria-labelledby="p-h">
			<h2 id="p-h">{m.pools_used()}</h2>
			<ul class="pools">
				{#each a.pools as p (p.address)}
					<li>
						<b>{partnerOf(a.symbol, p.partner)}</b><span class="r">{p.liquidity_usd === null ? '—' : fmtUsd(p.liquidity_usd)}</span>
						<span class="m">{dexName(p.dex)} · <a class="mono" href="https://www.geckoterminal.com/solana/pools/{p.address}" target="_blank" rel="noopener">{short(p.address)}</a></span>
						<span class="m r">{p.volume_h24_usd === null ? '' : m.vol24({ usd: fmtUsd(p.volume_h24_usd) })}</span>
					</li>
				{/each}
			</ul>
			<p class="muted" style="font-size:0.75rem;margin-top:10px">{m.pools_note()}</p>
		</section>
		<section class="sheet panel" aria-labelledby="s-h">
			<h2 id="s-h">{m.size_record()}</h2>
			<dl>
				<dt>{m.supply()}</dt><dd class="num">{a.supply === null ? '—' : `${num(a.supply)} ${a.symbol}`} <span class="muted">{m.supply_note()}</span></dd>
				{#if a.market_value_usd !== null}<dt>{m.market_value()}</dt><dd class="num">{fmtUsd(a.market_value_usd)}</dd>{/if}
				<dt>{m.stability()}</dt>
				<dd class="num">{a.scores.d30.score === null ? '—' : num(a.scores.d30.score)} <span class="muted">{m.d30()}</span> · {a.scores.d90.score === null ? '—' : num(a.scores.d90.score)} <span class="muted">{m.d90()}</span>{#if est} <Est />{/if}<br /><span class="muted">{m.stability_def({ pct: absPct(a.threshold_bp / 100) })}</span>
					{#if a.scores.d90.p95_abs_dev_bp !== null}<br /><span class="muted">{m.p95({ pct: absPct(a.scores.d90.p95_abs_dev_bp / 100) })}</span>{/if}
					{#if a.scores.d90.coverage < 0.8}<br /><span class="muted">{m.coverage({ pct: Math.round(a.scores.d90.coverage * 100) })}{a.scores.d90.coverage < 0.3 ? ` · ${m.not_ranked()}` : ''}</span>{/if}</dd>
				<dt>{m.events()}</dt><dd>{events.length ? m.events_in({ n: pl('events_n', events.length), days: a.window.days, hours: duration(events.reduce((/** @type {number} */ s, /** @type {any} */ e) => s + e.hours, 0)) }) : m.none_in_days({ days: a.window.days })}</dd>
				<dt>{m.liquidity()}</dt><dd class="num">{fmtUsd(totalLiq)} <span class="muted">{m.liq_note()}</span></dd>
			</dl>
		</section>
		{#each a.notes.filter((/** @type {any} */ n) => n.severity === 'caution') as n (n.code)}
			<section class="sheet panel note"><p style="font-size:0.8125rem">{n.text}</p></section>
		{/each}
		<Embed symbol={a.symbol} />
	</aside>
</div>

<style>
	.quiet { padding: 18px 8px; color: var(--color-muted); font-size: 0.875rem; }
	tr.greyed { color: var(--color-muted); }
	.note { padding: 14px 18px; border-left: 3px solid var(--color-reference); }
</style>
