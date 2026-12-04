<script>
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { theme } from '#lib/theme.svelte.js';
	import CopyButton from './CopyButton.svelte';

	/** @type {{ symbol: string }} */
	let { symbol } = $props();
	const slug = $derived(symbol.toLowerCase());
	const url = $derived(`${page.url.origin}/badge/${slug}.svg?size=card`);
	const code = $derived(`<img src="${url}" width="300" height="84" alt="${m.badge_alt({ symbol })}">`);
</script>

<section class="sheet panel" aria-labelledby="b-h">
	<h2 id="b-h">{m.embed_this()}</h2>
	<img src="/badge/{slug}.svg?size=card&theme={theme.dark ? 'dark' : 'light'}" width="300" height="84" alt={m.badge_alt({ symbol })} style="max-width:100%;height:auto" />
	<div class="codebox"><code>{code}</code><CopyButton text={code} /></div>
	<p style="font-size:0.8125rem;margin-top:10px"><a href="/embed#{slug}">{m.all_sizes()}</a></p>
</section>
