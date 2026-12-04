<script>
	import { SHARE, ZONES, linePath, z } from './zones.js';

	// Mini chart: the last 30 days on the shared zoned scale (never auto-fitted). Twelve of them sit in one table, so the decoration is
	// quiet: the Par band edges as two hairlines and a faint Drift tint; the gap chart keeps the full bands. Estimated history: 45 % line
	// and a dashed pencil rule on top. Stale: a dashed grey line and a hollow end dot. Events are solid event-colour slivers (3 px at least).
	/** @type {{ spark: [number, number, (number | null)?][], events?: { start: number, end: number }[], est?: boolean, stale?: boolean, width?: number, height?: number, label?: string }} */
	let { spark, events = [], est = false, stale = false, width = 176, height = 36, label = '' } = $props();

	const mid = $derived(height / 2);
	const half = $derived(height / 2);
	const end = $derived(spark.at(-1)?.[0] ?? 0);
	const from = $derived(end - 30 * 86400);
	const X = (/** @type {number} */ t) => ((t - from) / (30 * 86400)) * width;
	const Y = (/** @type {number} */ bp) => mid - z(bp / 100) * half;
	// A hole of more than 6 hours breaks the line: an unknown hour is never carried forward
	const pts = $derived(
		spark.flatMap((p, i) => {
			const gapBefore = i > 0 && p[0] - spark[i - 1][0] > 6 * 3600;
			return gapBefore ? [null, /** @type {[number, number]} */ ([X(p[0]), Y(p[1])])] : [/** @type {[number, number]} */ ([X(p[0]), Y(p[1])])];
		})
	);
	const last = $derived(spark.at(-1));
	const parTop = $derived(mid - SHARE[1] * half);
	const parBot = $derived(mid + SHARE[1] * half);
</script>

<svg class="chart" {width} {height} viewBox="0 0 {width} {height}" role="img" aria-label={label}>
	<g opacity="0.4">
		{#each [3, 2, 1] as i (i)}
			<rect x="0" y={mid - SHARE[i + 1] * half} {width} height={2 * SHARE[i + 1] * half} fill="var(--color-zone-{ZONES[i]})" />
		{/each}
	</g>
	<rect x="0" y={parTop} {width} height={parBot - parTop} fill="var(--color-surface)" />
	<line x1="0" x2={width} y1={parTop} y2={parTop} stroke="var(--color-grid)" stroke-width="1" />
	<line x1="0" x2={width} y1={parBot} y2={parBot} stroke="var(--color-grid)" stroke-width="1" />
	<line x1="0" x2={width} y1={mid} y2={mid} stroke="var(--color-par-line)" stroke-width="1" opacity="0.4" />
	{#each events.filter((e) => e.end > from) as e (e.start)}
		{@const x0 = X(Math.max(e.start, from))}
		{@const x1 = X(Math.min(e.end, end))}
		<rect x={Math.min(x0, width - 4) - 1.5} y="0" width={Math.max(3, x1 - x0) + 3} {height} fill="var(--color-event)" opacity="0.85" />
	{/each}
	<path d={linePath(pts)} fill="none" stroke={stale ? 'var(--color-stale)' : 'var(--color-measured)'} stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" opacity={est ? 0.45 : 1} stroke-dasharray={stale ? '3 2' : undefined} />
	{#if est}<line x1="0" x2={width - 6} y1="1" y2="1" stroke="var(--color-reference)" stroke-width="2" stroke-dasharray="4 3" />{/if}
	{#if last}
		<circle cx={width} cy={Y(last[1])} r="3" fill={stale ? 'var(--color-surface)' : 'var(--color-measured)'} stroke={stale ? 'var(--color-stale)' : 'var(--color-surface)'} stroke-width="1.5" />
	{/if}
</svg>
