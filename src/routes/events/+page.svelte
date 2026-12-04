<script>
	import { Rss } from '@lucide/svelte';
	import { page } from '$app/state';
	import { absPct, duration, gap as fmtGap, usd as fmtUsd, whenShort } from '#lib/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pl } from '#lib/phrase.js';
	import { assetBySymbol } from '#lib/peg/registry.js';
	import { GROUP_KEY, dirWord, missText, missWord, poolsAgree, slug } from '#lib/view.js';
	import RuleSheet from '#lib/ui/RuleSheet.svelte';
	import Seg from '#lib/ui/Seg.svelte';
	import TierChip from '#lib/ui/TierChip.svelte';
	import CopyButton from '#lib/ui/CopyButton.svelte';

	let { data } = $props();
	const ev = $derived(data.events);
	const cls = $derived(page.url.searchParams.get('class') ?? 'all');
	const inClass = (/** @type {{ symbol: string }} */ e) => cls === 'all' || GROUP_KEY[/** @type {'lst'} */ (assetBySymbol(e.symbol)?.cls ?? 'lst')] === cls;
	const events = $derived(ev.events.filter(inClass));
	const misses = $derived(ev.near_misses.filter(inClass));
	const filters = $derived([{ v: 'all', l: m.filter_all_short() }, { v: 'usd', l: m.filter_usd() }, { v: 'eur', l: m.filter_eur() }, { v: 'btc', l: m.filter_btc() }, { v: 'sol', l: m.filter_sol() }]);
	const link = (/** @type {string} */ v) => (v === 'all' ? '/events' : `/events?class=${v}`);
	let showAll = $state(false);
	const shown = $derived(showAll ? misses : misses.slice(0, 20));
	const hours = $derived(events.reduce((/** @type {number} */ s, /** @type {any} */ e) => s + e.hours, 0));
</script>

<svelte:head><title>{m.events_title()}</title></svelte:head>

<div class="pagehead">
	<h1>{m.events()}</h1>
	<p>{pl('events_quiet', ev.events.length, { days: ev.window_days })}</p>
	<div class="filters" style="margin-top:20px">
		<a class="btn btn-quiet" href="/feed.json"><Rss size={16} />JSON Feed</a>
		<a class="btn btn-quiet" href="/feed.xml"><Rss size={16} />Atom</a>
		<CopyButton text="{page.url.origin}/feed.json" label={m.copy_feed_link()} />
	</div>
</div>

<div class="section-head" style="margin-top:36px">
	<Seg label={m.filter_class()} value={cls} items={filters.map((f) => ({ value: f.v, label: f.l, href: link(f.v) }))} />
	<p style="margin:0">{events.length ? pl('events_total', events.length, { hours: duration(hours) }) : ''}</p>
</div>

<div class="two">
	<div class="stack">
		<section class="sheet" style="padding:14px 8px 6px" aria-label={m.events()}>
			{#if events.length}
				<table class="evtable">
					<thead><tr><th>{m.col_when()}</th><th>{m.col_what()}</th><th class="r">{m.col_at_peak()}</th><th class="r hide-s">{m.col_hours()}</th><th>{m.col_verdict()}</th></tr></thead>
					<tbody>
						{#each events as e (e.id)}
							<tr id={e.id} class:greyed={e.confidence === 'single_pool'}>
								<td class="nowrap"><a href="/asset/{slug(e.symbol)}?range=90#{e.id}"><b>{whenShort(e.start)}</b></a> UTC</td>
								<td><b>{e.symbol}</b> {m.event_vs_normal({ pct: absPct(e.peak_bp / 100), dir: dirWord(e) })} · {poolsAgree(e)} · {m.traded({ usd: fmtUsd(e.usd_volume) })}{#each e.annotations as an}{#if an.code === 'pair_event' && an.label}{' · '}{m.pair_dislocation()}{:else if an.code === 'lst_episode'}{' · '}{m.lst_episode({ assets: an.assets.join(', ') })}{:else if an.code === 'usd_anchor_suspect'}{' · '}{m.anchor_suspect()}{:else if an.code === 'btc_reference_suspect'}{' · '}{m.btc_ref_suspect()}{/if}{/each}</td>
								<td class="r gap">{fmtGap(e.gap_at_peak_bp / 100)}{#if e.estimated}<span class="est">{m.est()}</span>{/if}</td><td class="r hide-s">{e.hours}</td>
								<td><TierChip tier={e.severity} greyed={e.confidence === 'single_pool'} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			{:else}
				<p class="quiet">{m.no_events({ days: ev.window_days })}</p>
			{/if}
		</section>

		<section class="sheet" style="padding:14px 8px 6px" aria-labelledby="nm-h">
			<h2 id="nm-h" style="font-size:1.0625rem;font-weight:750;padding:6px 12px 2px">{m.didnt_count()}</h2>
			<p class="muted" style="font-size:0.8125rem;padding:0 12px 10px">{m.didnt_count_sub()} {pl('misses_total', ev.near_misses_count)}</p>
			{#if misses.length}
				<table class="evtable">
					<thead><tr><th>{m.col_when()}</th><th>{m.col_what()}</th><th class="r">{m.col_at_peak()}</th><th>{m.col_why()}</th></tr></thead>
					<tbody>
						{#each shown as x (x.id)}
							<tr><td class="nowrap">{whenShort(x.start)} UTC</td><td><b>{x.symbol}</b> {missText(x)}</td><td class="r gap">{fmtGap(x.gap_at_peak_bp / 100)}</td><td class="muted nowrap">{missWord(x)}</td></tr>
						{/each}
					</tbody>
				</table>
				{#if misses.length > 20}<p style="padding:8px 12px"><button type="button" class="linkbtn" onclick={() => (showAll = !showAll)}>{showAll ? m.show_fewer() : m.show_all_n({ n: misses.length })}</button></p>{/if}
				{#if ev.near_misses.length < ev.near_misses_count}<p class="muted" style="font-size:0.75rem;padding:8px 12px 10px">{m.misses_capped_all({ shown: ev.near_misses.length, total: ev.near_misses_count })}</p>{/if}
			{:else}
				<p class="quiet">{m.no_near_misses()}</p>
			{/if}
		</section>
	</div>
	<RuleSheet rule={ev.rule} />
</div>

<style>
	.two { display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 32px; align-items: start; }
	.quiet { padding: 18px 12px; color: var(--color-muted); font-size: 0.875rem; }
	tr.greyed { color: var(--color-muted); }
	@media (max-width: 1000px) { .two { grid-template-columns: minmax(0, 1fr); } }
</style>
