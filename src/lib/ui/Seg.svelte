<script>
	// Segmented control. With `href` on the items it is a set of links (the URL owns the state); otherwise buttons.
	/** @type {{ items: { value: string, label: string, href?: string }[], value: string, label: string, onselect?: (v: string) => void }} */
	let { items, value, label, onselect } = $props();
</script>

<div class="seg" role="group" aria-label={label}>
	{#each items as it (it.value)}
		{#if it.href}
			<a href={it.href} aria-current={it.value === value ? 'true' : undefined} data-sveltekit-reset="false" data-sveltekit-replacestate>{it.label}</a>
		{:else}
			<button type="button" aria-pressed={it.value === value} onclick={() => onselect?.(it.value)}>{it.label}</button>
		{/if}
	{/each}
</div>
