<script>
	// The token mark: an ink circle with the first letters of the ticker (the token image is not part of the data contract).
	/** @type {{ symbol: string, big?: boolean }} */
	let { symbol, big = false } = $props();
</script>

<span class="tok" class:big style="background:var(--color-text);color:var(--color-surface)" aria-hidden="true">{symbol.slice(0, 2).toUpperCase()}</span>
