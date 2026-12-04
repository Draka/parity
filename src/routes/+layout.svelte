<script>
	import '../app.css';
	import { onMount } from 'svelte';
	import { navigating, page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import Footer from '#lib/ui/Footer.svelte';
	import Topbar from '#lib/ui/Topbar.svelte';
	import { clock, dayYear } from '#lib/format.js';

	let { children } = $props();
	/** @type {{ source: string, stale: boolean, snapshot_at: number | null, cause: string | null, degraded: string[] } | undefined} */
	const meta = $derived(page.data.meta);
	// The "Sample figures" chip appears only when the pages serve fixtures or the committed snapshot
	const sample = $derived(!!meta && (meta.source === 'fixtures' || meta.source === 'snapshot' || meta.stale));
	const cause = $derived(
		({ coingecko: m.cause_coingecko, timeout: m.cause_timeout, no_source: m.cause_no_source, rpc: m.cause_rpc })[/** @type {'rpc'} */ (meta?.cause ?? '')]?.() ?? m.cause_unknown()
	);
	/** @type {Record<string, () => string>} */
	const DEGRADED = { rpc: m.degraded_rpc, jito: m.degraded_jito, marinade: m.degraded_marinade, pools_live: m.degraded_pools_live, prices_live: m.degraded_prices_live, live: m.degraded_live };
	const degraded = $derived((meta?.degraded ?? []).filter((d) => DEGRADED[d]));
	// A marker for tools (tests/look.mjs) that need to know the page is interactive
	onMount(() => (document.documentElement.dataset.hydrated = '1'));
</script>

<svelte:head>
	<meta name="description" content={m.meta_description()} />
	<meta property="og:site_name" content={m.app_name()} />
	<meta name="color-scheme" content="light dark" />
	<meta name="theme-color" content="#eef1f6" media="(prefers-color-scheme: light)" />
	<meta name="theme-color" content="#0d1020" media="(prefers-color-scheme: dark)" />
</svelte:head>

<a href="#main" class="skip">{m.skip_to_content()}</a>
<Topbar {sample} />
<main id="main" class="wrap" class:live-dim={!!navigating.to} aria-busy={!!navigating.to}>
	{#if meta?.stale}
		<div class="banner" role="status">
			<b>{m.stale_title()}</b>
			<span>{meta.snapshot_at ? m.stale_body({ cause, when: `${dayYear(meta.snapshot_at)}, ${clock(meta.snapshot_at)}` }) : m.stale_body_unknown({ cause })}</span>
		</div>
	{:else if degraded.length}
		<div class="banner" role="status">
			<b>{m.degraded_title()}</b>
			{#each degraded as d (d)}<span>{DEGRADED[d]()}</span>{/each}
		</div>
	{/if}
	{@render children()}
</main>
<Footer {sample} />
