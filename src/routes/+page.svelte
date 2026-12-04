<script>
	import { ArrowDown, Rss } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import Mini from '#lib/charts/Mini.svelte';
	import Ruler from '#lib/charts/Ruler.svelte';
	import { clock, day, daysBetween, duration, fixed, gap as fmtGap, num, short, stamp, usd as fmtUsd, whenShort, priceInRef, dollars } from '#lib/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pl } from '#lib/phrase.js';
	import { GROUPS, GROUP_KEY, eventLine, groupName, measuredAgainst, missText, missWord, slug, stateOf } from '#lib/view.js';
	import { ASSETS } from '#lib/peg/registry.js';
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
	const sort = $derived(page.url.searchParams.get('sort') === 'stability' ? 'stability' : 'gap');
	const asOf = $derived(a.as_of);

	const rows = $derived(
		a.assets.map((/** @type {any} */ x) => ({ ...x, st: stateOf(x), est: !!x.fair?.estimated, gapPct: x.live ? x.live.gap_bp / 100 : null }))
	);
	const counts = $derived({
		par: rows.filter((/** @type {any} */ r) => r.st === 'par').length,
		drift: rows.filter((/** @type {any} */ r) => ['drift', 'strain', 'break'].includes(r.st)).length,
		event: rows.filter((/** @type {any} */ r) => r.st === 'event').length,
		stale: rows.filter((/** @type {any} */ r) => r.st === 'stale').length
	});
	const sorted = $derived(
		[...rows]
			.filter((r) => show === 'all' || GROUP_KEY[/** @type {'lst'} */ (r.class)] === show)
			.sort((/** @type {any} */ x, /** @type {any} */ y) => (sort === 'gap' ? Math.abs(y.live?.gap_bp ?? 0) - Math.abs(x.live?.gap_bp ?? 0) : (y.scores.d30.score ?? -1) - (x.scores.d30.score ?? -1)))
	);
	// Steadiest, last 30 days: the 30-day score, coverage under 30 % is not ranked
	const ranked = $derived(
		rows
			.filter((/** @type {any} */ r) => r.scores.d30.score !== null && r.scores.d30.coverage >= 0.3)
			.sort((/** @type {any} */ x, /** @type {any} */ y) => y.scores.d30.score - x.scores.d30.score || x.scores.d30.p95_abs_dev_bp - y.scores.d30.p95_abs_dev_bp)
	);
	const events = $derived(ev.events);
	const lastEvent = $derived(events[0] ?? null);
	const evOf = (/** @type {string} */ s) => events.filter((/** @type {any} */ e) => e.symbol === s).map((/** @type {any} */ e) => ({ start: e.start, end: e.end }));
	const poolsLiq = (/** @type {any} */ r) => r.pools.reduce((/** @type {number} */ s, /** @type {any} */ p) => s + (p.liquidity_usd ?? 0), 0);
	const filters = $derived([{ v: 'all', l: m.filter_all() }, { v: 'usd', l: m.filter_usd() }, { v: 'eur', l: m.filter_eur() }, { v: 'btc', l: m.filter_btc() }, { v: 'sol', l: m.filter_sol() }]);
	const link = (/** @type {Record<string, string>} */ o) => {
		const u = new URL(page.url.href);
		for (const [k, v] of Object.entries(o)) v === 'all' || v === 'gap' ? u.searchParams.delete(k) : u.searchParams.set(k, v);
		return u.pathname + u.search + '#all';
	};

	// Fresh data every 5 minutes while the page is open; the server caches, so this is cheap
	onMount(() => {
		const id = setInterval(() => invalidateAll(), 5 * 60_000);
		return () => clearInterval(id);
	});
	const priceCell = (/** @type {any} */ r) => (r.price ? (r.price.usd ? dollars(r.price.usd, r.price.unit === 'BTC' ? 0 : r.price.unit === 'EUR' ? 4 : 2) : priceInRef(r.price)) : '—');
	const lastEv = (/** @type {any} */ r) => r.last_event;
	const rowSpark = (/** @type {any} */ r) => r.spark ?? [];
	const stabText = (/** @type {any} */ r, /** @type {'d30' | 'd90'} */ k) => (r.scores[k].score === null ? '—' : num(r.scores[k].score));
</script>

<svelte:head><title>{m.home_title()}</title></svelte:head>

<section class="hero">
	<div>
		<h1>{m.home_question()}</h1>
		<p class="lede">{m.home_lede_a()} <a href="/asset/jitosol">{m.home_lede_link1()}</a>{m.home_lede_b()} <a href="/method">{m.home_lede_link2()}</a> {m.home_lede_c()}</p>
		<p class="now">
			<StateChip state="par" label={pl('count_par', counts.par)} />
			<StateChip state="drift" label={pl('count_drifting', counts.drift)} />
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
		<h2 id="steady-h">{m.steadiest()} <a href="#all" style="font-weight:650">{m.ranking()}</a></h2>
		<ol class="steady">
			{#each ranked.slice(0, 5) as r, i (r.symbol)}
				<li><span class="k">{i + 1}</span><a href="/asset/{slug(r.symbol)}"><b>{r.symbol}</b></a><span class="bar"><i style="width:{r.scores.d30.score}%"></i></span><span class="v">{num(r.scores.d30.score)}</span></li>
			{/each}
			{#if ranked.length > 5}
				<li class="gapline"></li>
				{@const l = ranked.at(-1)}
				<li><span class="k">{ranked.length}</span><a href="/asset/{slug(l.symbol)}"><b>{l.symbol}</b></a><span class="bar"><i style="width:{l.scores.d30.score}%"></i></span><span class="v">{num(l.scores.d30.score)}</span></li>
			{/if}
		</ol>
		<p class="lastev">
			{#if lastEvent}
				{m.last_event_ago({ n: pl('days_n', daysBetween(lastEvent.end, asOf)) })} <a href="/asset/{slug(lastEvent.symbol)}#{lastEvent.id}">{lastEvent.symbol}, {day(lastEvent.start)}</a>. {pl('events_rare', events.length, { days: ev.window_days })}
			{:else}
				{m.no_event_window({ days: ev.window_days })}
			{/if}
			{m.score_def()}
		</p>
	</aside>
</section>

<section class="sheet ruler-wrap" aria-labelledby="ruler-h">
	<div class="ruler-head">
		<h2 id="ruler-h">{m.ruler_title({ n: rows.length })}</h2>
		<p>{m.ruler_note()} <a href="/method#scale">{m.ruler_link()}</a></p>
	</div>
	<Ruler items={rows.filter((/** @type {any} */ r) => r.live).map((/** @type {any} */ r) => ({ symbol: r.symbol, gap: r.gapPct, href: `/asset/${slug(r.symbol)}`, stale: r.st === 'stale' }))} />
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
				<th class="r" aria-sort={sort === 'stability' ? 'descending' : undefined}><a class="thlink" href={link({ sort: 'stability' })}>{m.col_stability()}{#if sort === 'stability'}<ArrowDown size={12} />{/if}</a><br /><span style="font-weight:400">{m.col_stability_sub()}</span></th>
				<th>{m.col_last_event()}</th>
			</tr>
		</thead>
		<tbody>
			{#each sorted as r, k (r.symbol)}
				<tr>
					<td class="rank">{k + 1}</td>
					<td><div class="asset"><Token symbol={r.symbol} /><a href="/asset/{slug(r.symbol)}"><b>{r.symbol}</b><span>{r.name}</span></a></div></td>
					<td class="hide-l muted">{measuredAgainst(r, fixed)}{#if r.est} <Est />{/if}</td>
					<td class="r price">{priceCell(r)}</td>
					<td class="r"><div class="gapcell"><span class="gap" style:color={r.st === 'stale' ? 'var(--color-stale)' : undefined}>{r.live ? fmtGap(r.gapPct) : '—'}</span><StateChip state={r.st} label={r.st === 'stale' && r.live ? `${m.state_stale()} ${duration(r.live.age_hours)}` : undefined} /></div></td>
					<td class="spark"><Mini spark={rowSpark(r)} events={evOf(r.symbol)} est={r.est} stale={r.st === 'stale'} label={m.mini_aria({ name: r.symbol })} /></td>
					<td class="r liq num">{poolsLiq(r) > 0 ? fmtUsd(poolsLiq(r)) : '—'}<span>{pl('pools_n', r.pools.length)}</span></td>
					<td class="r stab num"><b>{stabText(r, 'd30')}</b> <span class="muted">· {stabText(r, 'd90')}</span>{#if r.est} <Est />{/if}{#if r.scores.d90.coverage < 0.8}<span class="cov">{m.coverage({ pct: Math.round(r.scores.d90.coverage * 100) })}</span>{/if}{#if r.scores.d90.coverage < 0.3}<span class="cov">{m.not_ranked()}</span>{/if}</td>
					<td>
						{#if lastEv(r)}
							<span class="ev"><Glyph state="break" />{day(lastEv(r).start)} · {duration((lastEv(r).end - lastEv(r).start) / 3600)}</span>
						{:else}<span class="muted">{m.none_in({ days: ev.window_days })}</span>{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<ul class="mlist">
		{#each sorted as r (r.symbol)}
			<li>
				<div class="l1">
					<Token symbol={r.symbol} />
					<a href="/asset/{slug(r.symbol)}" style="color:inherit;text-decoration:none"><b>{r.symbol}</b><span class="ref">{measuredAgainst(r, fixed)}{#if r.est} <Est />{/if}</span></a>
					<span class="right"><span class="gap">{r.live ? fmtGap(r.gapPct) : '—'}</span><StateChip state={r.st} /></span>
				</div>
				<div class="spark"><Mini spark={rowSpark(r)} events={evOf(r.symbol)} est={r.est} stale={r.st === 'stale'} width={320} height={40} label={m.mini_aria({ name: r.symbol })} /></div>
				<div class="l3">
					<span>{m.col_price()} <b>{priceCell(r)}</b></span><span>{m.col_liquidity()} <b>{poolsLiq(r) > 0 ? fmtUsd(poolsLiq(r)) : '—'}</b></span>
					<span>{m.col_stability_short()} <b>{stabText(r, 'd30')}</b> · {stabText(r, 'd90')}</span>
					<span>{#if lastEv(r)}{m.col_last_event()} <b>{day(lastEv(r).start)}</b>{:else}{m.none_in({ days: ev.window_days })}{/if}</span>
				</div>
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
							<a class="id" href="/asset/{slug(e.symbol)}#{e.id}">{e.symbol}</a><span class="when">{whenShort(e.start)}</span>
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
	.steady li { display: grid; grid-template-columns: 18px 64px minmax(0, 1fr) 30px; align-items: center; gap: 8px; }
	.steady .k { color: var(--color-muted); font-variant-numeric: tabular-nums; }
	.steady a { color: inherit; text-decoration: none; }
	.steady b { font-weight: 750; }
	.steady .bar { height: 6px; border-radius: 3px; background: var(--color-sunken); overflow: hidden; }
	.steady .bar i { display: block; height: 100%; border-radius: 3px; background: var(--color-measured); }
	.steady .v { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
	.steady .gapline { grid-column: 1 / -1; display: block; border-top: 1px dashed var(--color-border); margin: 3px 0; height: 0; }
	.lastev { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--color-border); font-size: 0.8125rem; color: var(--color-muted); }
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
	.cov { display: block; font-size: 0.6875rem; color: var(--color-muted); font-weight: 400; white-space: nowrap; }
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
	.missed p.sub { font-size: 0.8125rem; color: var(--color-muted); padding: 0 18px 8px; }
	.missed li { grid-template-columns: 104px minmax(0, 1fr) auto; }
	.quiet { padding: 18px; color: var(--color-muted); font-size: 0.875rem; }
	.mlist { display: none; }
	@media (max-width: 1180px) { .hide-l { display: none; } }
	@media (max-width: 1000px) { .hero { grid-template-columns: 1fr; gap: 28px; } .two { grid-template-columns: 1fr; } }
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
