<script>
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { slug, symbolOf } from '#lib/view.js';
	import CopyButton from '#lib/ui/CopyButton.svelte';
	import Seg from '#lib/ui/Seg.svelte';
	import { theme } from '#lib/theme.svelte.js';

	let { data } = $props();
	const sym = $derived(symbolOf(page.url.searchParams.get('asset') ?? '') ?? 'JitoSOL');
	const s = $derived(slug(sym));
	const origin = $derived(page.url.origin);
	const th = $derived(theme.dark ? 'dark' : 'light');
	const snippets = $derived([
		{ id: 'inline', title: m.badge_inline(), sub: m.badge_inline_sub(), url: `${origin}/badge/${s}.svg?size=inline`, src: `/badge/${s}.svg?size=inline&theme=${th}`, w: data.inlineWidth[sym] ?? 200, h: 20 },
		{ id: 'card', title: m.badge_card(), sub: m.badge_card_sub(), url: `${origin}/badge/${s}.svg?size=card`, src: `/badge/${s}.svg?size=card&theme=${th}`, w: 300, h: 84 },
		{ id: 'chart', title: m.badge_chart(), sub: m.badge_chart_sub(), url: `${origin}/chart/${s}.svg?days=30`, src: `/chart/${s}.svg?days=30&theme=${th}`, w: 560, h: 244 }
	]);
	// Size attributes reserve the space before the image loads; the inline badge sits on the text's middle, like an icon
	const html = (/** @type {{ id: string, url: string, w: number, h: number }} */ sn) => `<img src="${sn.url}" width="${sn.w}" height="${sn.h}" alt="${m.badge_alt({ symbol: sym })}"${sn.id === 'inline' ? ' style="vertical-align:middle"' : ''}>`;
	const md = (/** @type {string} */ url) => `[![${m.badge_alt({ symbol: sym })}](${url})](${origin}/asset/${s})`;
	const stateName = $derived({ par: m.state_par(), drift: m.state_drift(), event: m.state_event(), stale: m.state_stale() });
	const stateWhat = $derived({ par: m.state_par_what(), drift: m.state_drift_what(), event: m.state_event_what(), stale: m.state_stale_what() });
</script>

<svelte:head><title>{m.embed_title()}</title></svelte:head>

<div class="pagehead">
	<h1>{m.embed_h1()}</h1>
	<p>{m.embed_lede()}</p>
</div>

<div class="section-head pick" style="margin-top:32px">
	<div><h2>{m.embed_pick()}</h2></div>
	<Seg wrap label={m.col_asset()} value={sym} items={data.symbols.map((/** @type {string} */ x) => ({ value: x, label: x, href: `/embed?asset=${slug(x)}` }))} />
</div>

<div class="stack" id={s}>
	{#each snippets as sn (sn.id)}
		<section class="sheet panel" aria-labelledby="h-{sn.id}">
			<h2 id="h-{sn.id}" style="font-size:1.0625rem">{sn.title}</h2>
			<p class="muted" style="font-size:0.8125rem;margin-bottom:14px">{sn.sub}</p>
			<div class="preview" class:darkbg={theme.dark}><img src={sn.src} width={sn.w} height={sn.h} alt={m.badge_alt({ symbol: sym })} style="max-width:100%;height:auto" /></div>
			<div class="codebox"><code>{html(sn)}</code><CopyButton text={html(sn)} label={m.copy_html()} /></div>
			<div class="codebox"><code>{md(sn.url)}</code><CopyButton text={md(sn.url)} label={m.copy_markdown()} /></div>
		</section>
	{/each}
</div>

<div class="section-head">
	<div><h2>{m.states_title()}</h2><p>{m.states_sub()}</p></div>
</div>
<div class="states">
	{#each data.states as st (st.id)}
		<section class="sheet panel">
			<h3 style="font-size:0.9375rem;font-weight:750;margin-bottom:4px">{stateName[/** @type {'par'} */ (st.state)]}</h3>
			<p class="muted" style="font-size:0.8125rem;margin-bottom:12px">{stateWhat[/** @type {'par'} */ (st.state)]}</p>
			<div class="preview">{@html st.inline.light}</div>
			<div class="preview darkbg" style="margin-top:8px">{@html st.inline.dark}</div>
			<div class="preview" style="margin-top:8px">{@html st.card.light}</div>
		</section>
	{/each}
</div>

<div class="section-head">
	<div><h2>{m.feeds_title()}</h2><p>{m.feeds_sub()}</p></div>
</div>
<section class="sheet panel">
	<div class="codebox"><code>{origin}/feed.json</code><CopyButton text="{origin}/feed.json" /></div>
	<div class="codebox"><code>{origin}/feed.xml</code><CopyButton text="{origin}/feed.xml" /></div>
	<p class="muted" style="font-size:0.8125rem;margin-top:12px">{m.feeds_ids()}</p>
</section>

<style>
	.preview { display: block; padding: 16px; border-radius: 8px; background: var(--color-background); border: 1px solid var(--color-border); overflow-x: auto; }
	.preview.darkbg { background: var(--color-night); }
	.preview :global(svg), .preview img { display: block; max-width: 100%; height: auto; }
	.stack > :global(*), .states > :global(*) { min-width: 0; }
	.pick { flex-wrap: wrap; }
	.pick > :global(.seg) { min-width: 0; }
	.states { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 20px; }
	.codebox code { padding: 9px 10px; }
</style>
