<script>
	// Segmented control. With `href` on the items it is a set of links (the URL owns the state); otherwise buttons.
	// `wrap`: many items (the embed asset picker) wrap onto more lines instead of overflowing a phone.
	/** @type {{ items: { value: string, label: string, href?: string }[], value: string, label: string, onselect?: (v: string) => void, wrap?: boolean }} */
	let { items, value, label, onselect, wrap = false } = $props();
</script>

<div class="seg" class:wrap role="group" aria-label={label}>
	{#each items as it (it.value)}
		{#if it.href}
			<a href={it.href} aria-current={it.value === value ? 'true' : undefined} data-sveltekit-reset="false" data-sveltekit-replacestate>{it.label}</a>
		{:else}
			<button type="button" aria-pressed={it.value === value} onclick={() => onselect?.(it.value)}>{it.label}</button>
		{/if}
	{/each}
</div>
