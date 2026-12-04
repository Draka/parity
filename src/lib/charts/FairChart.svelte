<script>
	import { m } from '#lib/paraglide/messages.js';
	import { fixed, day, whenShort } from '#lib/format.js';
	import { linePath } from './zones.js';

	/**
	 * LSTs: market price vs on-chain fair value, in SOL per token, on a linear axis. Fair value is a pencil line: solid when it was read
	 * on chain (JitoSOL, mSOL exact history), dashed with a hollow end dot when it is a back-projection (bSOL, JupSOL, INF).
	 * Rendered on the server at a nominal width; the box height is fixed per container width, so there is no jump on hydration.
	 * @type {{ rows: { t: number, gap: number, fair: number }[], days: number, estimated: boolean, name: string, readAt: number }}
	 */
	let { rows, days, estimated, name, readAt } = $props();
	let w = $state(806);
	let table = $state(false);
	const narrow = $derived(w < 560);
	const padL = $derived(narrow ? 52 : 62);
	const padR = $derived(narrow ? 78 : 92);
	const padT = 14;
	const plotH = $derived(narrow ? 200 : 220);
	const axisB = 26;
	const pw = $derived(Math.max(10, w - padL - padR));
	const tEnd = $derived((rows.at(-1)?.t ?? 0) + 3600);
	const tStart = $derived(tEnd - days * 86400);
	const vis = $derived(rows.filter((r) => r.t >= tStart).map((r) => ({ ...r, market: r.fair * (1 + r.gap / 1e4) })));
	const lo = $derived(Math.min(...vis.map((r) => Math.min(r.fair, r.market))));
	const hi = $derived(Math.max(...vis.map((r) => Math.max(r.fair, r.market))));
	// A nice step so the axis ends on round values
	const step = $derived.by(() => {
		const raw = (hi - lo || 0.002) / 4;
		const p = 10 ** Math.floor(Math.log10(raw));
		return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) ?? raw;
	});
	const min = $derived(Math.floor(lo / step) * step);
	const max = $derived(Math.ceil(hi / step) * step || min + step);
	const X = (/** @type {number} */ t) => padL + ((t - tStart) / (tEnd - tStart)) * pw;
	const Y = (/** @type {number} */ v) => padT + plotH - ((v - min) / (max - min)) * plotH;
	const yticks = $derived(Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step));
	const cut = (/** @type {typeof vis} */ list, /** @type {(r: (typeof vis)[number]) => number} */ f) => list.flatMap((r, i) => (i && r.t - list[i - 1].t > 2 * 3600 ? [null, /** @type {[number, number]} */ ([X(r.t + 1800), Y(f(r))])] : [/** @type {[number, number]} */ ([X(r.t + 1800), Y(f(r))])]));
	const market = $derived(linePath(cut(vis, (r) => r.market)));
	const fair = $derived(linePath(vis.map((r) => /** @type {[number, number]} */ ([X(r.t + 1800), Y(r.fair)]))));
	const last = $derived(vis.at(-1));
	const xticks = $derived.by(() => {
		const stepD = days <= 7 ? 1 : days <= 30 ? (narrow ? 10 : 5) : narrow ? 30 : 15;
		const first = Math.ceil(tStart / 86400 / stepD) * stepD * 86400;
		/** @type {number[]} */
		const out = [];
		for (let t = first; t < tEnd; t += stepD * 86400) out.push(t);
		return out;
	});
	const digits = $derived(step < 0.001 ? 4 : 3);
	const fy = $derived(last ? Y(last.fair) : 0);
	const my = $derived(last ? Y(last.market) : 0);
	const up = $derived(fy <= my);
	const H = $derived(padT + plotH + axisB);
</script>

<div class="fc" bind:clientWidth={w}>
	{#if last}
		<svg class="chart" viewBox="0 0 {w} {H}" role="img" aria-label={m.fair_chart_aria({ name, days })}>
			{#each yticks as v (v)}
				<line x1={padL} x2={padL + pw} y1={Y(v)} y2={Y(v)} stroke="var(--color-grid)" />
				<text x={padL - 8} y={Y(v) + 4} text-anchor="end">{fixed(v, digits)}</text>
			{/each}
			{#each xticks as t (t)}
				<line x1={X(t)} x2={X(t)} y1={padT + plotH} y2={padT + plotH + 5} stroke="var(--color-axis)" />
				<text x={X(t)} y={padT + plotH + 19} text-anchor="middle">{day(t)}</text>
			{/each}
			<path d={fair} fill="none" stroke="var(--color-reference)" stroke-width="2" stroke-dasharray={estimated ? '5 4' : undefined} stroke-linejoin="round" />
			<path d={market} fill="none" stroke="var(--color-measured)" stroke-width="1.6" stroke-linejoin="round" />
			{#if estimated}
				<circle cx={X(last.t + 1800)} cy={Y(last.fair)} r="4.5" fill="var(--color-surface)" stroke="var(--color-reference)" stroke-width="1.75" />
				<text x={X(last.t + 1800) - 8} y={Y(last.fair) - 9} text-anchor="end" class="halo" style="fill:var(--color-reference-ink);font-weight:700">{m.est()}</text>
			{:else}
				<circle cx={X(last.t + 1800)} cy={Y(last.fair)} r="4.5" fill="var(--color-reference)" stroke="var(--color-surface)" stroke-width="2" />
			{/if}
			<circle cx={X(last.t + 1800)} cy={Y(last.market)} r="4.5" fill="var(--color-measured)" stroke="var(--color-surface)" stroke-width="2" />
			<!-- end labels, pushed apart when the two values are close -->
			<text x={padL + pw + 10} y={(up ? Math.min(fy, my - 30) : Math.min(fy, my + 30) ) - 4}><tspan class="t-strong">{fixed(last.fair, 5)}</tspan><tspan x={padL + pw + 10} dy="14">{m.fair_value()}</tspan></text>
			<text x={padL + pw + 10} y={(up ? Math.max(my, fy + 30) : Math.max(my, fy - 30)) + 14}><tspan class="t-strong">{fixed(last.market, 5)}</tspan><tspan x={padL + pw + 10} dy="14">{m.market()}</tspan></text>
		</svg>
	{/if}
</div>
<div class="chartnote">
	<div class="legend">
		<span><i style="border-color:var(--color-measured)"></i>{m.legend_market_sol({ name })}</span>
		<span><i class:dash={estimated} style="border-color:var(--color-reference)"></i>{estimated ? m.legend_fair_est() : m.legend_fair_read()}</span>
	</div>
	<button type="button" class="linkbtn" aria-expanded={table} onclick={() => (table = !table)}>{table ? m.table_hide() : m.table_view()}</button>
</div>
{#if table}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="tableview" tabindex="0" role="region" aria-label={m.table_view()}>
		<table>
			<thead><tr><th>{m.col_hour()}</th><th class="r">{m.market()}</th><th class="r">{m.fair_value()}</th></tr></thead>
			<tbody>
				{#each [...vis].reverse() as r (r.t)}
					<tr><td>{whenShort(r.t)}</td><td class="r">{fixed(r.market, 5)}</td><td class="r">{fixed(r.fair, 5)}{#if estimated} <span class="est">{m.est()}</span>{/if}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	.fc { container-type: inline-size; }
	svg { width: 100%; height: 260px; }
	@container (max-width: 559px) { svg { height: 240px; } }
</style>
