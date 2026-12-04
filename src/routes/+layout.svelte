<script>
	import '../app.css';
	import { navigating, page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import Footer from '#lib/ui/Footer.svelte';
	import Topbar from '#lib/ui/Topbar.svelte';
	import { clock, dayYear } from '#lib/format.js';

	let { children } = $props();
	/** @type {{ source: string, stale: boolean, snapshot_at: number | null } | undefined} */
	const meta = $derived(page.data.meta);
	// The "Sample figures" chip appears only when the pages serve fixtures or the committed snapshot
	const sample = $derived(!!meta && (meta.source === 'fixtures' || meta.source === 'snapshot' || meta.stale));
</script>

<svelte:head>
	<meta name="description" content={m.meta_description()} />
	<meta property="og:site_name" content={m.app_name()} />
	<meta name="theme-color" content="#eef1f6" />
</svelte:head>

<a href="#main" class="skip">{m.skip_to_content()}</a>
<Topbar {sample} />
<main id="main" class="wrap" class:live-dim={!!navigating.to} aria-busy={!!navigating.to}>
	{#if meta?.stale}
		<div class="banner" role="status">
			<b>{m.stale_title()}</b>
			<span>{meta.snapshot_at ? m.stale_body({ when: `${dayYear(meta.snapshot_at)}, ${clock(meta.snapshot_at)}` }) : m.stale_body_unknown()}</span>
		</div>
	{/if}
	{@render children()}
</main>
<Footer {sample} />
