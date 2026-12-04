<script>
	import { m } from '#lib/paraglide/messages.js';
	import Glyph from './Glyph.svelte';

	// One word per state, identical in UI, badges and feeds. Precedence (decided by the caller): Stale > Event > the pair's usual basis > zone.
	/** @type {{ state: 'par' | 'drift' | 'strain' | 'break' | 'event' | 'stale' | 'basis', label?: string, class?: string }} */
	let { state, label, class: cls = '' } = $props();
	const names = $derived({ par: m.state_par(), drift: m.state_drift(), strain: m.state_strain(), break: m.state_break(), event: m.state_event(), stale: m.state_stale(), basis: m.state_basis() });
</script>

<span class="sev sev-{state === 'basis' ? 'par' : state} {cls}"><Glyph state={state === 'basis' ? 'par' : state} />{label ?? names[state]}</span>
