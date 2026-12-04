<script>
	import { m } from '#lib/paraglide/messages.js';
	import Glyph from './Glyph.svelte';

	// Event severity: Minor (wobble) = struck bars on rose with an event hairline; Depeg and Major = solid event fill.
	/** @type {{ tier: 'wobble' | 'depeg' | 'major', greyed?: boolean }} */
	let { tier, greyed = false } = $props();
	const label = $derived(tier === 'wobble' ? m.tier_minor() : tier === 'depeg' ? m.tier_depeg() : m.tier_major());
</script>

<span class="sev {tier === 'wobble' ? 'sev-minor' : 'sev-event'}" class:opacity-60={greyed}><Glyph state="break" />{label}</span>
