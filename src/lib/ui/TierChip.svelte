<script>
	import { m } from '#lib/paraglide/messages.js';
	import Glyph from './Glyph.svelte';

	// Event severity: Minor event = struck bars on rose with an event hairline; Depeg and Major depeg = solid event fill.
	/** @type {{ tier: 'minor' | 'depeg' | 'major', greyed?: boolean }} */
	let { tier, greyed = false } = $props();
	const label = $derived(tier === 'minor' ? m.tier_minor() : tier === 'depeg' ? m.tier_depeg() : m.tier_major());
</script>

<span class="sev {tier === 'minor' ? 'sev-minor' : 'sev-event'}" class:opacity-60={greyed}><Glyph state="break" />{label}</span>
