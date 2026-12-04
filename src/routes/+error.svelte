<script>
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { ASSETS } from '#lib/peg/registry.js';
	import { slug } from '#lib/view.js';

	const notFound = $derived(page.status === 404);
	const detail = $derived(page.error?.message ?? '');
</script>

<svelte:head><title>{notFound ? m.err_404_title() : m.err_up_title()}</title></svelte:head>

<div class="pagehead" role="alert">
	<h1>{notFound ? m.err_404_title() : m.err_up_title()}</h1>
	<p>{notFound ? m.err_404_body() : m.err_up_body()}</p>
	{#if !notFound && detail}<p class="muted" style="font-size:0.8125rem"><code class="k">{detail}</code></p>{/if}
	<div class="filters" style="margin-top:20px">
		<a class="btn btn-primary" href="/">{m.err_home()}</a>
		{#if !notFound}<a class="btn btn-quiet" href={page.url.pathname + page.url.search} data-sveltekit-reload>{m.err_retry()}</a>{/if}
	</div>
	{#if notFound}
		<p style="margin-top:28px;font-size:0.875rem">{#each ASSETS as a, i (a.symbol)}{i ? ' · ' : ''}<a href="/asset/{slug(a.symbol)}">{a.symbol}</a>{/each}</p>
	{/if}
</div>
