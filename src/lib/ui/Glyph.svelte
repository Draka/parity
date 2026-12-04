<script>
	// The `=` mark of a state: aligned (Par), offset (Drift, Strain), struck (Break, Event), four dashes (Stale). currentColor.
	/** @type {{ state: 'par' | 'drift' | 'strain' | 'break' | 'event' | 'stale', size?: number }} */
	let { state, size = 14 } = $props();
</script>

<svg viewBox="0 0 14 14" width={size} height={size} aria-hidden="true">
	{#if state === 'par'}
		<rect x="2" y="4.2" width="10" height="2.6" rx="1.3" fill="currentColor" /><rect x="2" y="8.2" width="10" height="2.6" rx="1.3" fill="currentColor" />
	{:else if state === 'drift'}
		<rect x="1" y="4.2" width="10" height="2.6" rx="1.3" fill="currentColor" /><rect x="3.5" y="8.2" width="10" height="2.6" rx="1.3" fill="currentColor" />
	{:else if state === 'strain'}
		<rect x="0" y="4.2" width="9.5" height="2.6" rx="1.3" fill="currentColor" /><rect x="4.5" y="8.2" width="9.5" height="2.6" rx="1.3" fill="currentColor" />
	{:else if state === 'stale'}
		<rect x="2" y="4.2" width="4" height="2.6" rx="1.3" fill="currentColor" /><rect x="8" y="4.2" width="4" height="2.6" rx="1.3" fill="currentColor" /><rect x="2" y="8.2" width="4" height="2.6" rx="1.3" fill="currentColor" /><rect x="8" y="8.2" width="4" height="2.6" rx="1.3" fill="currentColor" />
	{:else}
		<rect x="2" y="4.2" width="10" height="2.6" rx="1.3" fill="currentColor" /><rect x="2" y="8.2" width="10" height="2.6" rx="1.3" fill="currentColor" /><path d="M9.6 1.6 4.4 12.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
	{/if}
</svg>
