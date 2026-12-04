<script>
	import { ArrowDown, Rss } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import Mini from '#lib/charts/Mini.svelte';
	import Ruler from '#lib/charts/Ruler.svelte';
	import { clock, day, daysBetween, duration, fixed, gap as fmtGap, absPct, stamp, usd as fmtUsd, whenShort, priceInRef, dollars } from '#lib/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pl } from '#lib/phrase.js';
	import { GROUP_KEY, atUsualBasis, eventLine, heroCounts, missText, missWord, parPct, refCell, slug, stateOf } from '#lib/view.js';
	import Est from '#lib/ui/Est.svelte';
	import Glyph from '#lib/ui/Glyph.svelte';
	import Seg from '#lib/ui/Seg.svelte';
	import StateChip from '#lib/ui/StateChip.svelte';
	import TierChip from '#lib/ui/TierChip.svelte';
	import Token from '#lib/ui/Token.svelte';
	import RuleSheet from '#lib/ui/RuleSheet.svelte';

	let { data } = $props();
	const a = $derived(data.assets);
	const ev = $derived(data.events);
	const show = $derived(page.url.searchParams.get('show') ?? 'all');
	const sort = $derived(page.url.searchParams.get('sort') === 'atpar' ? 'atpar' : 'gap');
	const asOf = $derived(a.as_of);

	const rows = $derived(
		a.assets.map((/** @type {any} */ x) => ({ ...x, st: stateOf(x), est: !!x.fair?.estimated, gapPct: x.live ? x.live.gap_bp / 100 : null }))
	);
	const counts = $derived(heroCounts(rows));
	const usdc = $derived(rows.find((/** @type {any} */ r) => r.symbol === 'USDC'));
	const usdt = $derived(rows.find((/** @type {any} */ r) => r.symbol === 'USDT'));
	// The table counts USDC/USDT once: one pair row, read as USDC priced in USDT
	const units = $derived(rows.filter((/** @type {any} */ r) => r.symbol !== 'USDT').map((/** @type {any} */ r) => (r.symbol === 'USDC' ? { ...r, pair: true } : r)));
	const sorted = $derived(
		[...units]
			.filter((r) => show === 'all' || GROUP_KEY[/** @type {'lst'} */ (r.class)] === show)
			.sort((/** @type {any} */ x, /** @type {any} */ y) =>
				sort === 'gap' ? Math.abs(y.live?.gap_bp ?? 0) - Math.abs(x.live?.gap_bp ?? 0) : (x.scores?.rank ?? 99) - (y.scores?.rank ?? 99)
			)
	);
	// Most often at par, last 30 days: the engine's rank (coverage under 30 % and the USDC/USDT pair are not ranked)
	const ranked = $derived(rows.filter((/** @type {any} */ r) => r.scores?.rank).sort((/** @type {any} */ x, /** @type {any} */ y) => x.scores.rank - y.scores.rank));
	const events = $derived(ev.events);
	const lastEvent = $derived(events[0] ?? null);
	const lastConfident = $derived(events.find((/** @type {any} */ e) => e.confidence === 'multi_pool') ?? null);
	const evOf = (/** @type {string} */ s) => events.filter((/** @type {any} */ e) => e.symbol === s).map((/** @type {any} */ e) => ({ start: e.start, end: e.end }));
	const filters = $derived([{ v: 'all', l: m.filter_all() }, { v: 'usd', l: m.filter_usd() }, { v: 'eur', l: m.filter_eur() }, { v: 'btc', l: m.filter_btc() }, { v: 'sol', l: m.filter_sol() }]);
	const link = (/** @type {Record<string, string>} */ o) => {
		const u = new URL(page.url.href);
		for (const [k, v] of Object.entries(o)) v === 'all' || v === 'gap' ? u.searchParams.delete(k) : u.searchParams.set(k, v);
		return u.pathname + u.search + '#all';
	};
	// A common-mode run in the last 48 hours: the dollar stables moved together, so USDC itself may have moved
	const commonNow = $derived((a.common_mode ?? []).some((/** @type {any} */ c) => c.end >= asOf - 48 * 3600));
	// The same for the two bitcoin wrappers: the bitcoin reference they share may be off
	const btcCommonNow = $derived((a.btc_common_mode ?? []).some((/** @type {any} */ c) => c.end >= asOf - 48 * 3600));

	// Fresh data every 5 minutes while the page is open; the server caches, so this is cheap
	onMount(() => {
		const id = setInterval(() => invalidateAll(), 5 * 60_000);
		return () => clearInterval(id);
	});
	const priceCell = (/** @type {any} */ r) => (r.price ? (r.price.usd ? dollars(r.price.usd, r.price.unit === 'BTC' ? 0 : r.price.unit === 'EUR' ? 4 : 2) : priceInRef(r.price)) : '—');
	const rowSpark = (/** @type {any} */ r) => r.spark ?? [];
	const parText = (/** @type {any} */ r, /** @type {'d30' | 'd90'} */ k) => (r.scores ? parPct(r.scores[k].at_par_pct) : '—');
	const liqText = (/** @type {any} */ r) => (r.liquidity_usd === null ? '—' : fmtUsd(r.liquidity_usd));
	const liqWhy = (/** @type {any} */ r) => (r.unknown?.liquidity === 'pools_unavailable' ? m.unknown_pools_live() : r.unknown?.liquidity ? m.unknown_pool_liq() : undefined);
	const usdOff = (/** @type {number | null | undefined} */ v) => (v ? fixed(v, 4) : '—');
	const showUsual = (/** @type {any} */ r) => r.live && r.live.baseline_bp !== null && ['drift', 'strain', 'basis'].includes(r.st) && atUsualBasis(r);
	const usdQuoted = (/** @type {any} */ r) => r.symbol === 'PYUSD' || r.symbol === 'USDe';
</script>

<svelte:head><title>{m.home_title()}</title></svelte:head>

<section class="hero">
	<div>
		<h1>{m.home_question()}</h1>
		<p class="lede">{m.home_lede_a()} <a href="/asset/jitosol">{m.home_lede_link1()}</a>{m.home_lede_b()} <a href="/method">{m.home_lede_link2()}</a> {m.home_lede_c()}</p>
		<p class="now">
			<StateChip state="par" label={pl('count_par', counts.par)} />
			{#if counts.basis}<StateChip state="drift" label={pl('count_basis', counts.basis)} />{/if}
			{#if counts.drift}<StateChip state="drift" label={pl('count_drifting', counts.drift)} />{/if}
			{#if counts.pairBasis}<StateChip state="basis" label={m.count_pair_basis()} />{/if}
			{#if counts.stale}<StateChip state="stale" label={pl('count_stale', counts.stale)} />{/if}
			<span class="count">{counts.event ? pl('count_event_open', counts.event) : m.no_event_open()}</span>
			<span class="at">{m.as_of({ when: `${stamp(asOf)} UTC` })}</span>
		</p>
		<div class="actions">
			<a class="btn btn-primary" href="#all">{m.see_all()}<ArrowDown size={17} /></a>
			<a class="btn btn-quiet" href="/feed.xml"><Rss size={17} />{m.event_feed()}</a>
		</div>
	</div>
	<aside class="sheet latest" aria-labelledby="steady-h">
		<h2 id="steady-h">{m.most_at_par()}</h2>
		<ol class="steady">
			{#each ranked.slice(0, 5) as r (r.symbol)}
				<li>
					<span class="k">{r.scores.rank}</span><a href="/asset/{slug(r.symbol)}"><b>{r.symbol}</b></a><span class="bar"><i style="width:{r.scores.d30.at_par_pct}%"></i></span>
					<span class="v">{parPct(r.scores.d30.at_par_pct)}{#if r.est}<Est />{/if}</span><span class="p">{m.p95_short({ pct: absPct(r.scores.d30.p95_abs_gap_bp / 100) })}</span>
				</li>
			{/each}
			{#if ranked.length > 5}
				{@const l = ranked.at(-1)}
				<li class="gapline"></li>
				<li>
					<span class="k">{l.scores.rank}</span><a href="/asset/{slug(l.symbol)}"><b>{l.symbol}</b></a><span class="bar"><i style="width:{l.scores.d30.at_par_pct}%"></i></span>
					<span class="v">{parPct(l.scores.d30.at_par_pct)}{#if l.est}<Est />{/if}</span><span class="p">{m.p95_short({ pct: absPct(l.scores.d30.p95_abs_gap_bp / 100) })}</span>
				</li>
			{/if}
		</ol>
		<p class="lastev">{m.at_par_footer()}</p>
		<p class="lastev">
			{#if lastEvent}
				{m.last_event_ago({ n: pl('days_n', daysBetween(lastEvent.end, asOf)) })} <a href="/asset/{slug(lastEvent.symbol)}?range=90#{lastEvent.id}">{lastEvent.symbol}, {day(lastEvent.start)}</a>{#if lastEvent.confidence === 'single_pool'}{' '}({m.last_event_low()}){/if}.
				{#if lastEvent.confidence === 'single_pool' && lastConfident}{m.last_multi_event()} <a href="/asset/{slug(lastConfident.symbol)}?range=90#{lastConfident.id}">{lastConfident.symbol}, {day(lastConfident.start)}</a>.{/if}
				{pl('events_rare', events.length, { days: ev.window_days })}
			{:else}
				{m.no_event_window({ days: ev.window_days })}
			{/if}
		</p>
	</aside>
</section>

{#if commonNow}<div class="banner" role="status"><b>{m.anchor_suspect()}</b><span>{m.common_mode_banner()}</span></div>{/if}
{#if btcCommonNow}<div class="banner" role="status"><b>{m.btc_ref_suspect()}</b><span>{m.btc_common_mode_banner()}</span></div>{/if}

<section class="sheet ruler-wrap" aria-labelledby="ruler-h">
	<div class="ruler-head">
		<h2 id="ruler-h">{m.ruler_title({ n: rows.length })}</h2>
		<p>{m.ruler_note()} <a href="/method#scale">{m.ruler_link()}</a></p>
	</div>
	<Ruler
		items={units
			.filter((/** @type {any} */ r) => r.live)
			.map((/** @type {any} */ r) => ({ symbol: r.pair ? m.pair_ruler() : r.symbol, gap: r.gapPct, href: `/asset/${slug(r.symbol)}`, stale: r.st === 'stale', pair: !!r.pair }))}
	/>
</section>

<div class="section-head" id="all">
	<div>
		<h2>{m.table_title({ n: rows.length })}</h2>
		<p>{m.table_note()}</p>
	</div>
</div>
<section class="sheet" aria-label={m.table_title({ n: rows.length })}>
	<div class="tablebar">
		<Seg label={m.show()} value={show} items={filters.map((f) => ({ value: f.v, label: f.l, href: link({ show: f.v }) }))} />
		<div class="note"><span>{m.hourly_closes({ when: clock(asOf) })}</span></div>
	</div>
	<table class="board">
		<caption class="visually-hidden">{m.table_title({ n: rows.length })}</caption>
		<thead>
			<tr>
				<th class="rank">#</th><th>{m.col_asset()}</th><th class="hide-l">{m.col_measured_against()}</th><th class="r">{m.col_price()}</th>
				<th class="r" aria-sort={sort === 'gap' ? 'descending' : undefined}><a class="thlink" href={link({ sort: 'gap' })}>{m.col_gap_now()}{#if sort === 'gap'}<ArrowDown size={12} />{/if}</a></th>
				<th>{m.col_last_30()}</th><th class="r">{m.col_liquidity()}</th>
				<th class="r" aria-sort={sort === 'atpar' ? 'descending' : undefined}><a class="thlink" href={link({ sort: 'atpar' })}>{m.col_at_par()}{#if sort === 'atpar'}<ArrowDown size={12} />{/if}</a><br /><span style="font-weight:400">{m.col_at_par_sub()}</span></th>
				<th>{m.col_last_event()}</th>
			</tr>
		</thead>
		<tbody>
			{#each sorted as r, k (r.symbol)}
				<tr class:haspair={r.pair}>
					<td class="rank">{k + 1}</td>
					<td>
						{#if r.pair}
							<div class="asset"><Token symbol="USDC" /><a href="/asset/usdc"><b>{m.pair_name()}</b><span>{m.pair_sub()}</span></a></div>
						{:else}
							<div class="asset"><Token symbol={r.symbol} /><a href="/asset/{slug(r.symbol)}"><b>{r.symbol}</b><span>{r.name}</span></a></div>
						{/if}
					</td>
					<td class="hide-l muted">{r.pair ? m.pair_cell() : refCell(r)}{#if usdQuoted(r)}<span class="sub">{m.moves_with_usdc()}</span>{/if}</td>
					<td class="r price">{priceCell(r)}</td>
					<td class="r">
						<div class="gapcell"><span class="gap" style:color={r.st === 'stale' ? 'var(--color-stale)' : undefined}>{r.live ? fmtGap(r.gapPct) : '—'}</span><StateChip state={r.st} label={r.st === 'stale' && r.live ? `${m.state_stale()} ${duration(r.live.age_hours)}` : undefined} /></div>
						{#if r.pair}<span class="sub">{m.pair_gap_cell()}</span>{/if}
						{#if showUsual(r)}<span class="sub">{m.usual_gap({ gap: fmtGap(r.live.baseline_bp / 100) })}{#if r.est} <Est />{/if}</span>{/if}
					</td>
					<td class="spark"><Mini spark={rowSpark(r)} events={evOf(r.symbol)} est={r.est} stale={r.st === 'stale'} label={m.mini_aria({ name: r.pair ? m.pair_name() : r.symbol })} /></td>
					<td class="r liq num" title={liqWhy(r)}>{liqText(r)}<span>{liqWhy(r) ? m.unknown_liq_short() : pl('pools_n', r.pools.length)}</span></td>
					<td class="r stab num">
						<span class="nowrap"><b>{parText(r, 'd30')}</b> <span class="muted">· {parText(r, 'd90')}</span>{#if r.est}<Est />{/if}</span>
						{#if r.pair}<span class="cov">{m.pair_sub()} · {m.not_ranked()}</span>{:else if r.scores && r.scores.d30.coverage < 0.3}<span class="cov">{m.coverage({ pct: Math.round(r.scores.d30.coverage * 100) })} · {m.not_ranked()}</span>{:else if r.scores && r.scores.d90.coverage < 0.8}<span class="cov">{m.coverage({ pct: Math.round(r.scores.d90.coverage * 100) })}</span>{/if}
					</td>
					<td>
						{#if r.last_event}
							<span class="ev" class:greyed={r.last_event.confidence === 'single_pool'}><Glyph state="break" />{day(r.last_event.start)} · {duration(r.last_event.hours)}</span>
						{:else}<span class="muted nowrap">{m.none_in({ days: ev.window_days })}</span>{/if}
					</td>
				</tr>
				{#if r.pair}
					<tr class="pairsub"><td></td><td colspan="8" class="muted">{m.pair_sanity({ usdc: usdOff(a.pair?.anchor?.usdc_usd), usdt: usdOff(a.pair?.anchor?.usdt_usd) })}</td></tr>
				{/if}
			{/each}
		</tbody>
	</table>
	<ul class="mlist">
		{#each sorted as r (r.symbol)}
			<li>
				<div class="l1">
					<Token symbol={r.symbol} />
					<a href="/asset/{slug(r.symbol)}" style="color:inherit;text-decoration:none"><b>{r.pair ? m.pair_name() : r.symbol}</b><span class="ref">{r.pair ? m.pair_cell() : refCell(r)}{#if usdQuoted(r)}{' · '}{m.moves_with_usdc()}{/if}</span></a>
					<span class="right"><span class="gap">{r.live ? fmtGap(r.gapPct) : '—'}</span><StateChip state={r.st} /></span>
				</div>
				{#if r.pair || showUsual(r)}
					<p class="l2">{#if r.pair}{m.pair_gap_cell()}{/if}{#if r.pair && showUsual(r)}{' · '}{/if}{#if showUsual(r)}{m.usual_gap({ gap: fmtGap(r.live.baseline_bp / 100) })}{/if}</p>
				{/if}
				<div class="spark"><Mini spark={rowSpark(r)} events={evOf(r.symbol)} est={r.est} stale={r.st === 'stale'} width={320} height={40} label={m.mini_aria({ name: r.symbol })} /></div>
				<div class="l3">
					<span>{m.col_price()} <b>{priceCell(r)}</b></span><span>{m.col_liquidity()} <b>{liqText(r)}</b>{#if liqWhy(r)}{' '}<span class="muted">({liqWhy(r)})</span>{/if}</span>
					<span>{m.col_at_par()} <b>{parText(r, 'd30')}</b> · {parText(r, 'd90')}{#if r.est} <Est />{/if}</span>
					<span>{#if r.last_event}{m.col_last_event()} <b>{day(r.last_event.start)} · {duration(r.last_event.hours)}</b>{:else}{m.none_in({ days: ev.window_days })}{/if}</span>
				</div>
				{#if r.pair}<p class="l2">{m.pair_sanity({ usdc: usdOff(a.pair?.anchor?.usdc_usd), usdt: usdOff(a.pair?.anchor?.usdt_usd) })}</p>{/if}
			</li>
		{/each}
	</ul>
</section>

<div class="section-head" id="events">
	<div>
		<h2>{m.events()}</h2>
		<p>{pl('events_quiet', events.length, { days: ev.window_days })}</p>
	</div>
	<div class="filters"><a class="btn btn-quiet btn-sm" href="/feed.json">JSON</a><a class="btn btn-quiet btn-sm" href="/feed.xml">Atom</a><a class="btn btn-quiet btn-sm" href="/events">{m.all_events()}</a></div>
</div>
<div class="two">
	<div class="stack">
		<section class="sheet" aria-label={m.events_recent()}>
			{#if events.length}
				<ul class="events">
					{#each events.slice(0, 4) as e (e.id)}
						{@const l = eventLine(e, fmtUsd)}
						<li class:greyed={e.confidence === 'single_pool'}>
							<a class="id" href="/asset/{slug(e.symbol)}?range=90#{e.id}">{e.symbol}</a><span class="when">{whenShort(e.start)}</span>
							<span class="what"><b>{l.who}</b> {l.text}{#if e.usd_volume}{' · '}{m.traded({ usd: l.volume })}{/if}</span>
							<span class="dur">{duration(e.hours)}<span class="tier"><TierChip tier={e.severity} greyed={e.confidence === 'single_pool'} /></span></span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="quiet">{m.no_events({ days: ev.window_days })}</p>
			{/if}
		</section>
		<section class="sheet missed" aria-labelledby="missed-h">
			<h3 id="missed-h">{m.didnt_count()}</h3>
			<p class="sub">{m.didnt_count_sub()}</p>
			{#if ev.near_misses.length}
				<ul class="events">
					{#each ev.near_misses.slice(0, 4) as mm (mm.id)}
						<li><span class="when">{whenShort(mm.start)}</span><span class="what"><b>{mm.symbol}</b> {missText(mm)}</span><span class="dur">{missWord(mm)}</span></li>
					{/each}
				</ul>
			{:else}<p class="quiet">{m.no_near_misses()}</p>{/if}
		</section>
	</div>
	<RuleSheet rule={a.rule} />
</div>

<style>
	.hero { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 56px; align-items: end; padding: 56px 0 32px; }
	.hero h1 { font-size: 3.5rem; line-height: 1.02; letter-spacing: -0.03em; font-weight: 780; max-width: 12ch; }
	.lede { font-size: 1.125rem; line-height: 1.5; color: var(--color-muted); max-width: 58ch; margin-top: 18px; }
	.lede a { color: var(--color-text); }
	.now { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin-top: 24px; font-size: 0.9375rem; }
	.now .count { font-weight: 750; }
	.now .at { color: var(--color-muted); font-size: 0.8125rem; }
	.actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 24px; }
	.latest { padding: 18px 20px; }
	.latest h2 { font-size: 0.9375rem; font-weight: 700; display: flex; justify-content: space-between; align-items: center; }
	.steady { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 7px; font-size: 0.8125rem; }
	.steady li { display: grid; grid-template-columns: 18px 64px minmax(0, 1fr) auto 74px; align-items: center; gap: 8px; }
	.steady .p { color: var(--color-muted); font-size: 0.75rem; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.steady .k { color: var(--color-muted); font-variant-numeric: tabular-nums; }
	.steady a { color: inherit; text-decoration: none; }
	.steady b { font-weight: 750; }
	.steady .bar { height: 6px; border-radius: 3px; background: var(--color-sunken); overflow: hidden; }
	.steady .bar i { display: block; height: 100%; border-radius: 3px; background: var(--color-measured); }
	.steady .v { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.steady .gapline { grid-column: 1 / -1; display: block; border-top: 1px dashed var(--color-border); margin: 3px 0; height: 0; }
	.lastev { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--color-border); font-size: 0.8125rem; color: var(--color-muted); }
	.lastev + .lastev { margin-top: 8px; }
	.sub { display: block; font-size: 0.75rem; color: var(--color-muted); font-weight: 400; white-space: nowrap; margin-top: 2px; }
	td.r .sub { text-align: right; }
	tr.haspair td { border-bottom: 0; }
	tr.pairsub td { padding-top: 0; font-size: 0.75rem; }
	.ev.greyed { color: var(--color-muted); }
	.ev.greyed :global(svg) { opacity: 0.6; }
	.ruler-wrap { padding: 20px 24px 14px; }
	.ruler-head { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; margin-bottom: 12px; }
	.ruler-head h2 { font-size: 1rem; font-weight: 750; }
	.ruler-head p { font-size: 0.8125rem; color: var(--color-muted); }
	.price { font-variant-numeric: tabular-nums; }
	.gapcell { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
	.gapcell .gap { font-size: 0.9375rem; min-width: 58px; text-align: right; }
	.stab b { font-weight: 750; }
	.rank { color: var(--color-muted); width: 28px; font-variant-numeric: tabular-nums; }
	.ev { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
	.ev :global(svg) { color: var(--color-event); }
	.cov { display: block; font-size: 0.75rem; color: var(--color-muted); font-weight: 400; white-space: nowrap; }
	.liq span { color: var(--color-muted); font-size: 0.75rem; display: block; }
	.thlink { color: inherit; text-decoration: none; display: inline-flex; gap: 4px; align-items: center; }
	.tablebar { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 14px 16px; border-bottom: 1px solid var(--color-border); flex-wrap: wrap; }
	.tablebar .note { font-size: 0.8125rem; color: var(--color-muted); }
	.two { display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 32px; align-items: start; }
	.events { list-style: none; margin: 0; padding: 0; }
	.events li { display: grid; grid-template-columns: 76px 104px minmax(0, 1fr) auto; gap: 16px; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--color-border); font-size: 0.875rem; }
	.events li:last-child { border-bottom: 0; }
	.events li.greyed { color: var(--color-muted); }
	.events .id { font-weight: 750; color: inherit; }
	.events .when { color: var(--color-muted); font-variant-numeric: tabular-nums; }
	.events .what b { font-weight: 700; }
	.events .dur { font-variant-numeric: tabular-nums; font-weight: 700; text-align: right; white-space: nowrap; }
	.events .dur .tier { display: block; margin-top: 5px; }
	.missed h3 { font-size: 0.875rem; font-weight: 700; padding: 18px 18px 4px; }
	.missed p.sub { font-size: 0.8125rem; color: var(--color-muted); padding: 0 18px 8px; white-space: normal; }
	.missed li { grid-template-columns: 104px minmax(0, 1fr) auto; }
	.quiet { padding: 18px; color: var(--color-muted); font-size: 0.875rem; }
	.mlist { display: none; }
	@media (max-width: 1180px) { .hide-l { display: none; } }
	@media (max-width: 1000px) { .hero { grid-template-columns: 1fr; gap: 28px; } .two { grid-template-columns: minmax(0, 1fr); } }
	@media (max-width: 760px) {
		.hero { padding: 28px 0 20px; }
		.hero h1 { font-size: 2.375rem; }
		.lede { font-size: 1rem; }
		.ruler-wrap { padding: 16px 12px 10px; }
		.ruler-head { flex-direction: column; gap: 2px; padding: 0 4px; }
		table.board { display: none; }
		.tablebar { padding: 12px; }
		.tablebar :global(.seg) { max-width: 100%; overflow-x: auto; scrollbar-width: none; }
		.tablebar :global(.seg a) { white-space: nowrap; }
		.tablebar .note { display: none; }
		.mlist { display: block; list-style: none; margin: 0; padding: 0; }
		.mlist li { padding: 14px 14px 12px; border-bottom: 1px solid var(--color-border); }
		.mlist li:last-child { border-bottom: 0; }
		.mlist .l1 { display: flex; align-items: center; gap: 10px; }
		.mlist .l1 b { font-weight: 750; font-size: 1rem; }
		.mlist .l1 .ref { color: var(--color-muted); font-size: 0.75rem; display: block; line-height: 1.25; font-weight: 400; }
		.mlist .l1 .right { margin-left: auto; text-align: right; display: grid; justify-items: end; gap: 4px; }
		.mlist .l1 .gap { font-size: 1.0625rem; }
		.mlist .spark { margin: 10px 0 8px; }
		.mlist .l2 { font-size: 0.75rem; color: var(--color-muted); margin-top: 4px; }
		.mlist .l3 { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 0.75rem; color: var(--color-muted); }
		.mlist .l3 b { color: var(--color-text); font-weight: 650; }
		.events li { grid-template-columns: 1fr auto; gap: 4px 12px; padding: 12px 14px; }
		.events li .when { grid-column: 1; grid-row: 2; }
		.events li .what { grid-column: 1 / -1; }
		.events li .dur { grid-row: 1; grid-column: 2; }
		.events li .id { grid-row: 1; }
		.missed li { grid-template-columns: 1fr auto; }
		.missed li .when { grid-row: 1; }
	}
</style>
