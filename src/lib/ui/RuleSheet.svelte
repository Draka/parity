<script>
	import { m } from '#lib/paraglide/messages.js';
	import { absPct, duration } from '#lib/format.js';
	import StateChip from './StateChip.svelte';

	// The published rule v1 in words, with the thresholds and the zones. Numbers come from the registry (rule v1), not from copy.
	/** @type {{ rule: { version: string, calibration: string } }} */
	let { rule } = $props();
	const zones = $derived([
		{ z: /** @type {const} */ ('par'), t: m.zone_par() },
		{ z: /** @type {const} */ ('drift'), t: m.zone_drift() },
		{ z: /** @type {const} */ ('strain'), t: m.zone_strain() },
		{ z: /** @type {const} */ ('break'), t: m.zone_break() }
	]);
</script>

<section class="sheet rule" id="rule" aria-labelledby="rule-h">
	<h2 id="rule-h">{m.rule_title()}</h2>
	<p class="muted" style="margin-top:6px;font-size:0.875rem">{m.rule_intro()}</p>
	<ol>
		<li>{@html m.rule_1()}</li>
		<li>{@html m.rule_2()}</li>
	</ol>
	<p class="ends">{@html m.rule_event()}</p>
	<div class="thr">
		<div><span>{m.thr_usd_lst()}</span><span class="r">{absPct(0.15)}</span></div>
		<div><span>INF</span><span class="r">{absPct(0.25)}</span></div>
		<div><span>EURC</span><span class="r">{absPct(0.4)} · {duration(8)}</span></div>
		<div><span>{m.thr_btc()}</span><span class="r">{absPct(0.5)}</span></div>
	</div>
	<p class="ends">{@html m.rule_severity()}</p>
	<h3 id="scale" style="font-size:0.9375rem;font-weight:750;margin-top:20px">{m.scale_title()}</h3>
	<p class="ends" style="margin-top:4px">{m.scale_intro()}</p>
	<div class="zones">
		{#each zones as zn (zn.z)}
			<div style="background:{zn.z === 'par' ? 'var(--color-surface)' : `var(--color-zone-${zn.z})`}"><StateChip state={zn.z} /><span class="r">{zn.t}</span></div>
		{/each}
	</div>
	<p class="ver">{m.rule_version({ version: rule.version })} {rule.calibration} <a href="/method">{m.method_link()}</a></p>
</section>

<style>
	.rule { padding: 22px 24px; }
	.rule h2 { font-size: 1.125rem; font-weight: 750; }
	.rule ol { list-style: decimal; margin: 14px 0 0; padding-left: 22px; display: grid; gap: 8px; }
	.rule li::marker { font-weight: 750; color: var(--color-muted); }
	.ends { margin-top: 14px; color: var(--color-muted); font-size: 0.875rem; }
	.thr { margin-top: 14px; border: 1px solid var(--color-border); border-radius: 8px; font-size: 0.8125rem; }
	.thr div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 12px; }
	.thr div + div { border-top: 1px solid var(--color-border); }
	.thr .r { font-variant-numeric: tabular-nums; font-weight: 650; white-space: nowrap; }
	.zones { margin-top: 18px; display: grid; border: 1px solid var(--color-border); border-radius: 8px; overflow: hidden; font-size: 0.8125rem; }
	.zones div { display: grid; grid-template-columns: 96px 1fr; align-items: center; padding: 7px 12px; }
	.zones div + div { border-top: 1px solid var(--color-border); }
	.zones .r { font-variant-numeric: tabular-nums; text-align: right; font-weight: 650; }
	.ver { margin-top: 14px; font-size: 0.75rem; color: var(--color-muted); }
	@media (max-width: 760px) { .rule { padding: 18px 16px; } }
</style>
