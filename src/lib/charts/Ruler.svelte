<script>
	import { m } from '#lib/paraglide/messages.js';
	import { gap as fmtGap } from '#lib/format.js';
	import { SHARE, ZONES, level, z } from './zones.js';

	// The Parity ruler: every asset on one zoned axis, never auto-scaled. Horizontal on wide screens (labels placed greedily in up to 3
	// lanes above and below with leader lines), vertical on phones (above par up, labels dodged in a column).
	/** @type {{ items: { symbol: string, gap: number, href: string, stale?: boolean }[] }} */
	let { items } = $props();
	let w = $state(0);

	const zoneName = $derived({ drift: m.state_drift(), strain: m.state_strain(), break: m.state_break(), par: m.state_par() });
	const fill = (/** @type {string} */ zn) => (zn === 'par' ? 'var(--color-surface)' : `var(--color-zone-${zn})`);
	const zoneAt = (/** @type {number} */ g) => level(g);
	const vertical = $derived(w > 0 && w < 640);

	// ---- horizontal ----
	const LANES = 4;
	const LANE_H = 22;
	const AXIS_H = 46;
	const above = LANES * LANE_H + 10;
	const total = above + AXIS_H + LANES * LANE_H + 10;
	const H = total + 26;
	const half = $derived(w / 2 - 1);
	const X = (/** @type {number} */ v) => w / 2 + z(v) * half;
	const textW = (/** @type {string} */ s, bold = false) => s.length * (bold ? 7.6 : 7.1);
	const placed = $derived.by(() => {
		if (!w || vertical) return [];
		const sorted = [...items].sort((a, b) => X(a.gap) - X(b.gap));
		const used = { up: Array(LANES).fill(-Infinity), down: Array(LANES).fill(-Infinity) };
		return sorted.map((a) => {
			const x = X(a.gap);
			const lw = textW(a.symbol, true) + 6 + textW(fmtGap(a.gap));
			/** @type {{ side: 'up' | 'down', lane: number, lx: number } | null} */
			let best = null;
			// Nearest lane first; within a lane the label may slide right until it would no longer sit over its own dot
			for (let lane = 0; lane < LANES && !best; lane++)
				for (const side of /** @type {const} */ (['up', 'down'])) {
					const centred = Math.max(4, Math.min(w - lw - 4, x - lw / 2));
					const lx = Math.max(centred, used[side][lane] + 12);
					if (lx + lw <= w - 4 && lx <= x - 4) {
						best = { side, lane, lx };
						break;
					}
				}
			best ??= { side: 'up', lane: LANES - 1, lx: Math.max(4, Math.min(w - lw - 4, x - lw / 2)) };
			used[best.side][best.lane] = best.lx + lw;
			return { a, x, lw, ...best };
		});
	});

	// ---- vertical ----
	const VH = 470;
	const padT = 22;
	const padB = 22;
	const ph = VH - padT - padB;
	const bx = 54;
	const ax = 84;
	const lx = 118;
	const vmid = padT + ph / 2;
	const vhalf = ph / 2;
	const VY = (/** @type {number} */ v) => vmid - z(v) * vhalf;
	const vitems = $derived.by(() => {
		const list = items.map((a) => ({ a, y: VY(a.gap), ly: 0 })).sort((p, q) => p.y - q.y);
		let prev = -Infinity;
		for (const it of list) {
			it.ly = Math.max(it.y, prev + 17);
			prev = it.ly;
		}
		const over = (list.at(-1)?.ly ?? 0) - (padT + ph - 4);
		if (over > 0) {
			let next = Infinity;
			for (let k = list.length - 1; k >= 0; k--) {
				list[k].ly = Math.min(list[k].ly - over, next - 17);
				next = list[k].ly;
			}
		}
		return list;
	});
	const fmtEdge = (/** @type {number} */ s, /** @type {number} */ e) => (s < 0 ? '−' : '+') + e.toFixed(2) + '%';
	const aria = $derived(m.ruler_aria({ n: items.length }));
</script>

<div bind:clientWidth={w} class="ruler">
	{#if w > 0 && !vertical}
		<svg class="chart" width={w} height={H} viewBox="0 0 {w} {H}" role="img" aria-label={aria}>
			{#each [3, 2, 1, 0] as i (i)}
				<rect x={w / 2 - SHARE[i + 1] * half} y="0" width={2 * SHARE[i + 1] * half} height={total} fill={fill(ZONES[i])} rx={i === 3 ? 10 : 0} />
			{/each}
			{#each [['drift', 1], ['strain', 2], ['break', 3]] as [zn, i] (zn)}
				{#each [-1, 1] as s (s)}
					<text x={w / 2 + s * ((SHARE[Number(i)] + SHARE[Number(i) + 1]) / 2) * half} y={above + AXIS_H / 2 + 18} text-anchor="middle" style="fill:var(--color-{zn}-ink);font-weight:700;font-size:11.5px">{zoneName[/** @type {'drift'} */ (zn)]}</text>
				{/each}
			{/each}
			<text x={w / 2} y={above + AXIS_H / 2 + 18} text-anchor="middle" style="fill:var(--color-muted);font-weight:700;font-size:11.5px">{zoneName.par}</text>
			<line x1="0" x2={w} y1={above + AXIS_H / 2} y2={above + AXIS_H / 2} stroke="var(--color-axis)" />
			<line x1={w / 2} x2={w / 2} y1="4" y2={total - 4} stroke="var(--color-par-line)" opacity="0.5" />
			{#each [0.1, 0.5, 2] as e (e)}
				{#each [-1, 1] as s (s)}
					<line x1={X(s * e)} x2={X(s * e)} y1={total} y2={total + 5} stroke="var(--color-axis)" />
					<text x={X(s * e)} y={total + 18} text-anchor="middle">{fmtEdge(s, e)}</text>
				{/each}
			{/each}
			<text x={w / 2} y={total + 18} text-anchor="middle" class="t-strong">0</text>
			<text x="4" y={total + 18}>{m.ruler_below()}</text>
			<text x={w - 4} y={total + 18} text-anchor="end">{m.ruler_above()}</text>
			{#each placed as p (p.a.symbol)}
				{@const ly = p.side === 'up' ? above - 8 - p.lane * LANE_H : above + AXIS_H + 18 + p.lane * LANE_H}
				<line x1={p.x} x2={p.x} y1={above + AXIS_H / 2} y2={p.side === 'up' ? ly + 5 : ly - 13} stroke="var(--color-text)" opacity="0.35" />
				<a href={p.a.href}>
					<text x={p.lx} y={ly} class="halo"><tspan class="t-strong" style="font-size:13px">{p.a.symbol}</tspan><tspan dx="6" style="font-size:13px;fill:var(--color-text)">{fmtGap(p.a.gap)}</tspan></text>
				</a>
			{/each}
			{#each placed as p (p.a.symbol)}
				<circle class="dot" cx={p.x} cy={above + AXIS_H / 2} r="6" fill={p.a.stale ? 'var(--color-surface)' : 'var(--color-measured)'} stroke={p.a.stale ? 'var(--color-stale)' : fill(zoneAt(p.a.gap))} stroke-width="2.5" />
			{/each}
		</svg>
	{:else if w > 0}
		<svg class="chart" width={w} height={VH} viewBox="0 0 {w} {VH}" role="img" aria-label={aria}>
			{#each [3, 2, 1, 0] as i (i)}
				<rect x={bx} y={vmid - SHARE[i + 1] * vhalf} width={w - bx} height={2 * SHARE[i + 1] * vhalf} fill={fill(ZONES[i])} />
			{/each}
			{#each [0.1, 0.5, 2] as e (e)}
				{#each [-1, 1] as s (s)}
					<line x1={bx} x2={w} y1={VY(s * e)} y2={VY(s * e)} stroke="var(--color-grid)" />
					<text x={bx - 6} y={VY(s * e) + 4} text-anchor="end">{fmtEdge(s, e)}</text>
				{/each}
			{/each}
			<line x1={bx} x2={w} y1={vmid} y2={vmid} stroke="var(--color-par-line)" opacity="0.55" />
			<text x={bx - 6} y={vmid + 4} text-anchor="end" class="t-strong">0</text>
			{#each [['drift', 1], ['strain', 2], ['break', 3]] as [zn, i] (zn)}
				{#each [-1, 1] as s (s)}
					<text x={w - 8} y={vmid - s * ((SHARE[Number(i)] + SHARE[Number(i) + 1]) / 2) * vhalf + 4} text-anchor="end" style="fill:var(--color-{zn}-ink);font-weight:700;font-size:11px">{zoneName[/** @type {'drift'} */ (zn)]}</text>
				{/each}
			{/each}
			<text x={bx - 6} y={padT - 8} text-anchor="end">{m.ruler_above()}</text>
			<text x={bx - 6} y={VH - 6} text-anchor="end">{m.ruler_below()}</text>
			<line x1={ax} x2={ax} y1={padT} y2={padT + ph} stroke="var(--color-axis)" />
			{#each vitems as it (it.a.symbol)}
				<path d="M{ax} {it.y}H{ax + 14}L{lx - 6} {it.ly}" fill="none" stroke="var(--color-text)" opacity="0.35" />
				<a href={it.a.href}><text x={lx} y={it.ly + 4} class="halo"><tspan class="t-strong" style="font-size:12.5px">{it.a.symbol}</tspan><tspan dx="6" style="font-size:12.5px;fill:var(--color-text)">{fmtGap(it.a.gap)}</tspan></text></a>
			{/each}
			{#each vitems as it (it.a.symbol)}
				<circle cx={ax} cy={it.y} r="5" fill="var(--color-measured)" stroke={fill(zoneAt(it.a.gap))} stroke-width="2" />
			{/each}
		</svg>
	{:else}
		<div style="height:{H}px"></div>
	{/if}
</div>

<style>
	.ruler { width: 100%; }
	.dot { transition: cx 600ms var(--ease-out); }
	a { cursor: pointer; }
	a:hover :global(.t-strong) { text-decoration: underline; }
	@media (prefers-reduced-motion: reduce) { .dot { transition: none; } }
</style>
