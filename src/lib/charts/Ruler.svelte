<script>
	import { m } from '#lib/paraglide/messages.js';
	import { gap as fmtGap, absPct } from '#lib/format.js';
	import { SHARE, ZONES, level, z } from './zones.js';

	// The Parity ruler: every asset on one zoned axis, never auto-scaled. Horizontal on wide containers (labels placed greedily in up to
	// 4 lanes above and below with leader lines), vertical on narrow ones (above par up, labels dodged in two columns). Both are rendered
	// on the server at a default width and the container query shows one, so there is no empty box and no jump before JavaScript; the
	// client re-measures and re-lays the labels. The USDC/USDT pair is one hollow, paired marker: one pair basis, not two moves.
	/** @type {{ items: { symbol: string, gap: number, href: string, stale?: boolean, pair?: boolean }[] }} */
	let { items } = $props();
	let w = $state(1200);

	const zoneName = $derived({ drift: m.state_drift(), strain: m.state_strain(), break: m.state_break(), par: m.state_par() });
	const fill = (/** @type {string} */ zn) => (zn === 'par' ? 'var(--color-surface)' : `var(--color-zone-${zn})`);
	const zoneAt = (/** @type {number} */ g) => level(g);
	const labelOf = (/** @type {(typeof items)[number]} */ a) => (a.pair ? `±${absPct(a.gap)}` : fmtGap(a.gap));

	// ---- horizontal ----
	const hw = $derived(Math.max(w, 640));
	const LANES = 4;
	const LANE_H = 22;
	const AXIS_H = 46;
	const above = LANES * LANE_H + 10;
	const total = above + AXIS_H + LANES * LANE_H + 10;
	const H = total + 26;
	const half = $derived(hw / 2 - 1);
	const X = (/** @type {number} */ v) => hw / 2 + z(v) * half;
	const textW = (/** @type {string} */ s, bold = false) => s.length * (bold ? 7.8 : 7.2);
	const placed = $derived.by(() => {
		const sorted = [...items].sort((a, b) => X(a.gap) - X(b.gap));
		const used = { up: Array(LANES).fill(-Infinity), down: Array(LANES).fill(-Infinity) };
		return sorted.map((a) => {
			const x = X(a.gap);
			const lw = textW(a.symbol, true) + 6 + textW(labelOf(a)) + 8;
			/** @type {{ side: 'up' | 'down', lane: number, lx: number } | null} */
			let best = null;
			// Nearest lane first; within a lane the label may slide right until it would no longer sit over its own dot
			for (let lane = 0; lane < LANES && !best; lane++)
				for (const side of /** @type {const} */ (['up', 'down'])) {
					const centred = Math.max(4, Math.min(hw - lw - 4, x - lw / 2));
					const lx = Math.max(centred, used[side][lane] + 14);
					if (lx + lw <= hw - 4 && lx <= x - 4) {
						best = { side, lane, lx };
						break;
					}
				}
			best ??= { side: 'up', lane: LANES - 1, lx: Math.max(4, Math.min(hw - lw - 4, x - lw / 2)) };
			used[best.side][best.lane] = best.lx + lw;
			return { a, x, lw, ...best };
		});
	});

	// ---- vertical ----
	const vw = $derived(w < 640 ? w : 358);
	const VH = 470;
	const padT = 22;
	const padB = 22;
	const ph = VH - padT - padB;
	const bx = 58;
	const ax = 84;
	const lx = 112;
	const vmid = padT + ph / 2;
	const vhalf = ph / 2;
	const VY = (/** @type {number} */ v) => vmid - z(v) * vhalf;
	const col2 = $derived(lx + Math.max(118, (vw - lx) / 2));
	// Labels stay within about one line of their dot: when the first column is full, they move to a second column instead of being
	// pushed down into a band they don't belong to
	const vitems = $derived.by(() => {
		const list = [...items].map((a) => ({ a, y: VY(a.gap), ly: 0, col: 0 })).sort((p, q) => p.y - q.y);
		const prev = [-Infinity, -Infinity];
		for (const it of list) {
			const c0 = Math.max(it.y, prev[0] + 17);
			if (c0 - it.y <= 12 || vw - col2 < 96) {
				it.ly = c0;
				prev[0] = c0;
			} else {
				it.col = 1;
				it.ly = Math.max(it.y, prev[1] + 17);
				prev[1] = it.ly;
			}
		}
		return list;
	});
	const fmtEdge = (/** @type {number} */ s, /** @type {number} */ e) => fmtGap(s * e);
	const aria = $derived(m.ruler_aria({ n: items.length }));
</script>

<div bind:clientWidth={w} class="ruler">
	<svg class="chart horiz" viewBox="0 0 {hw} {H}" preserveAspectRatio="xMinYMin meet" role="img" aria-label={aria}>
		{#each [3, 2, 1, 0] as i (i)}
			<rect x={hw / 2 - SHARE[i + 1] * half} y="0" width={2 * SHARE[i + 1] * half} height={total} fill={fill(ZONES[i])} rx={i === 3 ? 10 : 0} />
		{/each}
		{#each [['drift', 1], ['strain', 2], ['break', 3]] as [zn, i] (zn)}
			{#each [-1, 1] as s (s)}
				<text x={hw / 2 + s * ((SHARE[Number(i)] + SHARE[Number(i) + 1]) / 2) * half} y={above + AXIS_H / 2 + 18} text-anchor="middle" style="fill:var(--color-{zn}-ink);font-weight:700;font-size:12px">{zoneName[/** @type {'drift'} */ (zn)]}</text>
			{/each}
		{/each}
		<text x={hw / 2 + 8} y={above + AXIS_H / 2 + 18} style="fill:var(--color-muted);font-weight:700;font-size:12px">{zoneName.par}</text>
		<line x1="0" x2={hw} y1={above + AXIS_H / 2} y2={above + AXIS_H / 2} stroke="var(--color-axis)" />
		<line x1={hw / 2} x2={hw / 2} y1="4" y2={total - 4} stroke="var(--color-par-line)" opacity="0.5" />
		{#each [0.1, 0.5, 2] as e (e)}
			{#each [-1, 1] as s (s)}
				<line x1={X(s * e)} x2={X(s * e)} y1={total} y2={total + 5} stroke="var(--color-axis)" />
				<text x={X(s * e)} y={total + 18} text-anchor="middle">{fmtEdge(s, e)}</text>
			{/each}
		{/each}
		<text x={hw / 2} y={total + 18} text-anchor="middle" class="t-strong">0</text>
		<text x="4" y={total + 18}>{m.ruler_below()}</text>
		<text x={hw - 4} y={total + 18} text-anchor="end">{m.ruler_above()}</text>
		{#each placed as p (p.a.symbol)}
			{@const ly = p.side === 'up' ? above - 8 - p.lane * LANE_H : above + AXIS_H + 18 + p.lane * LANE_H}
			{#if p.a.pair}
				<line x1={X(-p.a.gap)} x2={p.x} y1={above + AXIS_H / 2} y2={above + AXIS_H / 2} stroke="var(--color-measured)" stroke-width="2" opacity="0.5" />
			{/if}
			<line x1={p.x} x2={p.x} y1={above + AXIS_H / 2} y2={p.side === 'up' ? ly + 5 : ly - 13} stroke="var(--color-text)" opacity="0.35" />
		{/each}
		{#each placed as p (p.a.symbol)}
			{@const ly = p.side === 'up' ? above - 8 - p.lane * LANE_H : above + AXIS_H + 18 + p.lane * LANE_H}
			<a href={p.a.href}>
				<rect x={p.lx - 4} y={ly - 16} width={p.lw} height="24" fill="transparent" />
				<text x={p.lx} y={ly} class="halo"><tspan class="t-strong" style="font-size:13px">{p.a.symbol}</tspan><tspan dx="6" style="font-size:13px;fill:var(--color-text)">{labelOf(p.a)}</tspan></text>
			</a>
		{/each}
		{#each placed as p (p.a.symbol)}
			{#if p.a.pair}
				{#each [X(-p.a.gap), p.x] as cx (cx)}
					<circle class="dot" {cx} cy={above + AXIS_H / 2} r="5.5" fill="var(--color-surface)" stroke="var(--color-measured)" stroke-width="2.5" />
				{/each}
			{:else}
				<circle class="dot" cx={p.x} cy={above + AXIS_H / 2} r="6" fill={p.a.stale ? 'var(--color-surface)' : 'var(--color-measured)'} stroke={p.a.stale ? 'var(--color-stale)' : fill(zoneAt(p.a.gap))} stroke-width="2.5" />
			{/if}
		{/each}
	</svg>
	<svg class="chart vert" viewBox="0 0 {vw} {VH}" preserveAspectRatio="xMinYMin meet" role="img" aria-label={aria}>
		{#each [3, 2, 1, 0] as i (i)}
			<rect x={bx} y={vmid - SHARE[i + 1] * vhalf} width={vw - bx} height={2 * SHARE[i + 1] * vhalf} fill={fill(ZONES[i])} />
		{/each}
		{#each [0.1, 0.5, 2] as e (e)}
			{#each [-1, 1] as s (s)}
				<line x1={bx} x2={vw} y1={VY(s * e)} y2={VY(s * e)} stroke="var(--color-grid)" />
				<text x={bx - 6} y={VY(s * e) + 4} text-anchor="end">{fmtEdge(s, e)}</text>
			{/each}
		{/each}
		<line x1={bx} x2={vw} y1={vmid} y2={vmid} stroke="var(--color-par-line)" opacity="0.55" />
		<text x={bx - 6} y={vmid + 4} text-anchor="end" class="t-strong">0</text>
		{#each [['drift', 1], ['strain', 2], ['break', 3]] as [zn, i] (zn)}
			{#each [-1, 1] as s (s)}
				<!-- at the outer edge of the band: labels cluster near par, so the names stay clear of them -->
				<text x={vw - 8} y={s > 0 ? vmid - SHARE[Number(i) + 1] * vhalf + 16 : vmid + SHARE[Number(i) + 1] * vhalf - 7} text-anchor="end" style="fill:var(--color-{zn}-ink);font-weight:700;font-size:12px">{zoneName[/** @type {'drift'} */ (zn)]}</text>
			{/each}
		{/each}
		<text x={bx - 6} y={padT - 8} text-anchor="end">{m.ruler_above()}</text>
		<text x={bx - 6} y={VH - 6} text-anchor="end">{m.ruler_below()}</text>
		<line x1={ax} x2={ax} y1={padT} y2={padT + ph} stroke="var(--color-axis)" />
		{#each vitems as it (it.a.symbol)}
			{#if it.a.pair}
				<line x1={ax} x2={ax} y1={VY(-it.a.gap)} y2={it.y} stroke="var(--color-measured)" stroke-width="2" opacity="0.5" />
			{/if}
			<path d="M{ax} {it.y}H{ax + 12}L{(it.col ? col2 : lx) - 6} {it.ly}" fill="none" stroke="var(--color-text)" opacity="0.35" />
		{/each}
		<!-- labels after every leader line, so no line crosses a label -->
		{#each vitems as it (it.a.symbol)}
			{@const tx = it.col ? col2 : lx}
			<a href={it.a.href}>
				<rect x={tx - 4} y={it.ly - 11} width="118" height="24" fill="transparent" />
				<text x={tx} y={it.ly + 4} class="halo"><tspan class="t-strong" style="font-size:12.5px">{it.a.symbol}</tspan><tspan dx="6" style="font-size:12.5px;fill:var(--color-text)">{labelOf(it.a)}</tspan></text>
			</a>
		{/each}
		{#each vitems as it (it.a.symbol)}
			{#if it.a.pair}
				{#each [VY(-it.a.gap), it.y] as cy (cy)}
					<circle cx={ax} {cy} r="4.5" fill="var(--color-surface)" stroke="var(--color-measured)" stroke-width="2" />
				{/each}
			{:else}
				<circle cx={ax} cy={it.y} r="5" fill={it.a.stale ? 'var(--color-surface)' : 'var(--color-measured)'} stroke={it.a.stale ? 'var(--color-stale)' : fill(zoneAt(it.a.gap))} stroke-width="2" />
			{/if}
		{/each}
	</svg>
</div>

<style>
	.ruler { width: 100%; container-type: inline-size; }
	.ruler svg { width: 100%; }
	.horiz { height: 268px; }
	.vert { display: none; height: 470px; }
	@container (max-width: 639px) {
		.horiz { display: none; }
		.vert { display: block; }
	}
	.dot { transition: cx 600ms var(--ease-out); }
	a { cursor: pointer; }
	a:hover :global(.t-strong) { text-decoration: underline; }
	@media (prefers-reduced-motion: reduce) { .dot { transition: none; } }
</style>
