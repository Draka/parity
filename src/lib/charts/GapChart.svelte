<script>
	import { m } from '#lib/paraglide/messages.js';
	import { pl } from '#lib/phrase.js';
	import { absPct, bp as fmtBp, duration, gap as fmtGap, usd as fmtUsd, when, whenShort, day } from '#lib/format.js';
	import { missShort } from '#lib/view.js';
	import { EDGES, SHARE, ZONES, linePath, z } from './zones.js';

	/**
	 * The gap chart: hourly consensus gap on the zoned scale (or linear on request), the rule's normal range (7-day median +- threshold),
	 * events as vertical washes with a bar on top, near misses as rings, an hourly volume strip, a crosshair tooltip and a table twin.
	 * Rendered on the server at a nominal width (the desktop column); the SVG scales inside a box whose height is fixed per container
	 * width, so nothing is empty before JavaScript and nothing moves when the client re-measures.
	 * @type {{
	 *   rows: { t: number, gap: number, base: number | null, pools: number, usd: number, flagged: boolean }[],
	 *   events: { id: string, start: number, end: number, peak_bp: number, peak_t: number, gap_at_peak_bp: number, hours: number }[],
	 *   misses: { id: string, start: number, end: number, gap_at_peak_bp: number, reason: string, needed: number, hours: number }[],
	 *   threshold: number, days: number, scale: 'zoned' | 'linear', estimated?: boolean, name: string, reference: string
	 * }}
	 */
	let { rows, events, misses, threshold, days, scale, estimated = false, name, reference } = $props();

	let w = $state(806);
	let hi = $state(/** @type {number | null} */ (null));
	let table = $state(false);
	const narrow = $derived(w < 560);
	const padL = $derived(narrow ? 50 : 58);
	const padR = $derived(narrow ? 10 : 64);
	const padT = 34;
	const plotH = $derived(narrow ? 240 : 290);
	const volH = 54;
	const axisB = 26;
	const pw = $derived(Math.max(10, w - padL - padR));
	const tEnd = $derived((rows.at(-1)?.t ?? 0) + 3600);
	const tStart = $derived(tEnd - days * 86400);
	const vis = $derived(rows.filter((r) => r.t >= tStart));
	const X = (/** @type {number} */ t) => padL + ((t - tStart) / (tEnd - tStart)) * pw;
	const mid = $derived(padT + plotH / 2);
	const half = $derived(plotH / 2);

	// Linear scale: a symmetric span chosen from a fixed list so it never rescales smoothly with the data
	const span = $derived.by(() => {
		const peak = Math.max(0.2, threshold / 100 + 0.05, ...vis.map((r) => Math.abs(r.gap / 100)));
		return [0.2, 0.5, 1, 2, 4, 6].find((s) => s >= peak) ?? 6;
	});
	const pos = $derived(scale === 'zoned' ? z : (/** @type {number} */ v) => Math.max(-1, Math.min(1, v / span)));
	const Y = (/** @type {number} */ pct) => mid - pos(pct) * half;
	const ticks = $derived(scale === 'zoned' ? [0.1, 0.5, 2] : [span / 2, span].filter((v, i, a) => a.indexOf(v) === i));
	// Zone bands as [zone, from%, to%]: in the linear scale they sit where they really are and stop at the edge of the span
	const bands = $derived(
		ZONES.map((zn, i) => /** @type {const} */ ([zn, EDGES[i], scale === 'zoned' ? EDGES[i + 1] : Math.min(EDGES[i + 1], span)])).filter((b) => b[1] < b[2])
	);
	const label = (/** @type {number} */ s, /** @type {number} */ e) => fmtGap(s * e);
	const H = $derived(padT + plotH + axisB + volH + 24);
	const zoneName = $derived({ par: m.state_par(), drift: m.state_drift(), strain: m.state_strain(), break: m.state_break() });

	const pts = $derived(vis.map((r, i) => {
		const prev = vis[i - 1];
		return { r, p: /** @type {[number, number]} */ ([X(r.t + 1800), Y(r.gap / 100)]), cut: !!prev && r.t - prev.t > 2 * 3600 };
	}));
	/** @param {(p: (typeof pts)[number]) => [number, number] | null} f */
	const run = (f) => pts.flatMap((q) => (q.cut ? [null, f(q)] : [f(q)]));
	const linePts = $derived(run((q) => q.p));
	// The normal is a property of the week, not of an hour: it is drawn through hours with no close
	/** @param {(base: number) => number} f */
	const normal = (f) => pts.map((q) => (q.r.base === null ? null : /** @type {[number, number]} */ ([q.p[0], Y(f(q.r.base / 100))])));
	const upPts = $derived(normal((b) => b + threshold / 100));
	const dnPts = $derived(normal((b) => b - threshold / 100));
	const midPts = $derived(normal((b) => b));
	// The ribbon: filled between up and down for each run of known baseline
	const ribbon = $derived.by(() => {
		let d = '';
		/** @type {[number, number][]} */
		let top = [];
		/** @type {[number, number][]} */
		let bot = [];
		const flush = () => {
			if (top.length > 1) d += 'M' + top.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + 'L' + [...bot].reverse().map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + 'Z';
			top = [];
			bot = [];
		};
		for (const q of pts) {
			if (q.r.base === null) flush();
			if (q.r.base === null) continue;
			top.push([q.p[0], Y(q.r.base / 100 + threshold / 100)]);
			bot.push([q.p[0], Y(q.r.base / 100 - threshold / 100)]);
		}
		flush();
		return d;
	});
	const last = $derived(pts.at(-1));

	// Events in view, each labelled with the gap at its peak hour (the dot on the line) and how far that was off the normal. A label
	// that would overlap the previous one is dropped; the wash and the bar stay.
	const evs = $derived.by(() => {
		let right = -Infinity;
		return events
			.filter((v) => v.end > tStart)
			.sort((p, q) => p.start - q.start)
			.map((v) => {
				const x0 = X(Math.max(v.start, tStart));
				const x1 = X(v.end);
				const ww = Math.max(8, x1 - x0);
				const cx = (x0 + x1) / 2;
				const text = m.event_label({ gap: fmtGap(v.gap_at_peak_bp / 100), off: absPct(v.peak_bp / 100) });
				const lw = (duration(v.hours).length + text.length) * 6.4 + 10;
				const lx = Math.min(Math.max(cx, padL + lw / 2), padL + pw - lw / 2);
				const show = lx - lw / 2 > right + 12;
				if (show) right = lx + lw / 2;
				const peak = v.peak_t >= tStart ? { x: X(v.peak_t + 1800), y: Y(v.gap_at_peak_bp / 100) } : null;
				return { v, x0, ww, cx, lx, text, show, peak };
			});
	});

	// x ticks: a day label every 1, 7 or 14 days depending on the range, on UTC midnights
	const xticks = $derived.by(() => {
		const step = days <= 7 ? 1 : days <= 30 ? (narrow ? 10 : 5) : narrow ? 30 : 15;
		const first = Math.ceil(tStart / 86400 / step) * step * 86400;
		/** @type {number[]} */
		const out = [];
		for (let t = first; t < tEnd; t += step * 86400) out.push(t);
		return out;
	});

	const vmax = $derived(Math.max(1, ...vis.map((r) => r.usd)));
	const volPath = $derived.by(() => {
		const base = padT + plotH + axisB + 10 + volH;
		let n = '';
		let e = '';
		for (const r of vis) {
			const x = X(r.t + 1800).toFixed(1);
			const seg = `M${x} ${base}V${(base - Math.max(1, (r.usd / vmax) * volH)).toFixed(1)}`;
			if (events.some((v) => r.t >= v.start && r.t < v.end)) e += seg;
			else n += seg;
		}
		return { n, e, base };
	});
	const bw = $derived(Math.max(1, pw / Math.max(1, vis.length) - 0.6));

	// Near-miss rings sit on the hour of the move; only the largest two in view carry a written label
	const rings = $derived(
		misses
			.filter((mm) => mm.end > tStart)
			.map((mm) => {
				const inside = vis.filter((r) => r.t >= mm.start && r.t < mm.end);
				const r = inside.length ? inside.reduce((a, x) => (Math.abs(x.gap - mm.gap_at_peak_bp) < Math.abs(a.gap - mm.gap_at_peak_bp) ? x : a)) : null;
				return { mm, x: X((r?.t ?? mm.start) + 1800), y: Y(mm.gap_at_peak_bp / 100), have: !!r };
			})
	);
	// Up to two labels, the largest misses; each tries four spots around its ring and is dropped if every spot overlaps a label
	// already placed, an event label, or leaves the plot
	const labelled = $derived.by(() => {
		/** @type {{ x0: number, y0: number, x1: number, y1: number }[]} */
		const boxes = evs.filter((e) => e.show).map((e) => ({ x0: e.lx - 140, y0: 0, x1: e.lx + 140, y1: padT }));
		const hit = (/** @type {{ x0: number, y0: number, x1: number, y1: number }} */ b) => boxes.some((o) => b.x0 < o.x1 + 6 && b.x1 > o.x0 - 6 && b.y0 < o.y1 + 4 && b.y1 > o.y0 - 4);
		const out = [];
		for (const q of [...rings].filter((r) => r.have).sort((a, b) => Math.abs(b.mm.gap_at_peak_bp) - Math.abs(a.mm.gap_at_peak_bp)).slice(0, 2)) {
			const text = missShort(q.mm);
			const tw = Math.max(m.miss_title().length * 7, text.length * 6.4);
			for (const [left, below] of [[q.x > padL + pw * 0.55, q.y < mid], [q.x <= padL + pw * 0.55, q.y < mid], [q.x > padL + pw * 0.55, q.y >= mid], [q.x <= padL + pw * 0.55, q.y >= mid]]) {
				const lx = left ? q.x - 14 : q.x + 14;
				const ly = below ? q.y + 26 : q.y - 22;
				const b = { x0: left ? lx - tw : lx, y0: ly - 13, x1: left ? lx : lx + tw, y1: ly + 19 };
				// never across the par line, which would strike the text
				if (b.x0 < padL || b.x1 > padL + pw || b.y0 < padT || b.y1 > padT + plotH || (b.y0 < mid + 2 && b.y1 > mid - 2) || hit(b)) continue;
				boxes.push(b);
				out.push({ q, left, below, lx, ly, text });
				break;
			}
		}
		return out;
	});
	const missInView = $derived(rings.some((q) => q.have));

	/** @param {PointerEvent} e */
	function move(e) {
		const box = /** @type {SVGElement} */ (e.currentTarget).getBoundingClientRect();
		const x = e.clientX - box.left;
		let best = 0;
		let bd = Infinity;
		pts.forEach((q, i) => {
			const d = Math.abs(q.p[0] - x);
			if (d < bd) (bd = d), (best = i);
		});
		hi = best;
	}
	/** @param {KeyboardEvent} e */
	function key(e) {
		if (e.key === 'ArrowLeft') hi = Math.max(0, (hi ?? pts.length) - 1);
		else if (e.key === 'ArrowRight') hi = Math.min(pts.length - 1, (hi ?? -1) + 1);
		else if (e.key === 'Escape') hi = null;
		else return;
		e.preventDefault();
	}
	const tip = $derived(hi === null ? null : pts[hi]);
	const ariaLabel = $derived(m.gap_chart_aria({ name, reference, days, value: last ? fmtGap(last.r.gap / 100) : '—' }));
</script>

<div class="relative gc" bind:clientWidth={w}>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<svg
			class="chart"
			viewBox="0 0 {w} {H}"
			role="img"
			aria-label={ariaLabel}
			tabindex="0"
			onpointermove={move}
			onpointerleave={() => (hi = null)}
			onkeydown={key}
			onblur={() => (hi = null)}
		>
			{#each [...bands].reverse() as [zn, a, b] (zn)}
				<rect x={padL} y={Y(b)} width={pw} height={Math.max(0, Y(-b) - Y(b))} fill={zn === 'par' ? 'var(--color-surface)' : `var(--color-zone-${zn})`} />
			{/each}
			{#each ticks as e (e)}
				{#each [-1, 1] as s (s)}
					<line x1={padL} x2={padL + pw} y1={Y(s * e)} y2={Y(s * e)} stroke="var(--color-grid)" />
					<text x={padL - 8} y={Y(s * e) + 4} text-anchor="end">{label(s, e)}</text>
				{/each}
			{/each}
			<line x1={padL} x2={padL + pw} y1={mid} y2={mid} stroke="var(--color-par-line)" opacity="0.55" />
			<text x={padL - 8} y={mid + 4} text-anchor="end" class="t-strong">0</text>
			{#if !narrow}
				<!-- zone names in the right gutter, off the plot: nothing to collide with -->
				{#each ZONES.slice(1) as zn, i (zn)}
					{#each [-1, 1] as s (s)}
						{@const a = scale === 'zoned' ? (SHARE[i + 1] + SHARE[i + 2]) / 2 : null}
						{#if a !== null || EDGES[i + 1] < span}
							<text x={padL + pw + 8} y={mid - s * (a ?? ((Math.min(EDGES[i + 2], span) + EDGES[i + 1]) / 2 / span)) * half + 4} style="fill:var(--color-{zn}-ink);font-weight:700;font-size:12px">{zoneName[zn]}</text>
						{/if}
					{/each}
				{/each}
				<text x={padL + pw + 8} y={mid + 4} style="fill:var(--color-muted);font-weight:700;font-size:12px">{zoneName.par}</text>
			{/if}
			{#each xticks as t (t)}
				<line x1={X(t)} x2={X(t)} y1={padT + plotH} y2={padT + plotH + 5} stroke="var(--color-axis)" />
				<text x={X(t)} y={padT + plotH + 19} text-anchor="middle">{day(t)}</text>
			{/each}

			{#each evs as e (e.v.id)}
				<rect x={e.cx - e.ww / 2} y={padT} width={e.ww} height={plotH} fill="var(--color-event)" opacity="0.13" />
				<rect x={e.cx - e.ww / 2} y={padT - 4} width={e.ww} height="4" fill="var(--color-event)" rx="1" />
				{#if e.show}<text x={e.lx} y={padT - 10} text-anchor="middle"><tspan class="t-strong">{duration(e.v.hours)}</tspan><tspan dx="6">{e.text}</tspan></text>{/if}
			{/each}

			<path d={ribbon} fill="var(--color-reference)" opacity="0.1" />
			<path d={linePath(upPts)} fill="none" stroke="var(--color-reference)" stroke-width="1" opacity="0.7" />
			<path d={linePath(dnPts)} fill="none" stroke="var(--color-reference)" stroke-width="1" opacity="0.7" />
			<path d={linePath(midPts)} fill="none" stroke="var(--color-reference)" stroke-width="1.5" />

			{#if estimated && !evs.some((e) => e.show)}
				<line x1={padL} x2={padL + pw} y1={padT - 4} y2={padT - 4} stroke="var(--color-reference)" stroke-width="2" stroke-dasharray="5 4" />
				<text x={padL + 2} y={padT - 12} style="fill:var(--color-reference-ink);font-weight:700">{m.est_reference()}</text>
			{/if}
			<path d={linePath(linePts)} fill="none" stroke="var(--color-measured)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" opacity={estimated ? 0.45 : 1} />

			{#each evs as e (e.v.id)}
				{#if e.peak}<circle cx={e.peak.x} cy={e.peak.y} r="4" fill="var(--color-event)" stroke="var(--color-surface)" stroke-width="1.5" />{/if}
			{/each}
			{#each rings as q (q.mm.id)}
				{#if q.have}
					<circle cx={q.x} cy={q.y} r="5.5" fill="var(--color-surface)" stroke="var(--color-strain)" stroke-width="2"><title>{whenShort(q.mm.start)} UTC: {missShort(q.mm)}</title></circle>
				{/if}
			{/each}
			{#each labelled as l (l.q.mm.id)}
				<line x1={l.q.x + (l.left ? -3 : 3)} y1={l.q.y + (l.below ? 4 : -4)} x2={l.lx + (l.left ? 2 : -2)} y2={l.ly + (l.below ? -10 : 4)} stroke="var(--color-text)" opacity="0.4" />
				<text x={l.lx} y={l.ly} text-anchor={l.left ? 'end' : 'start'} class="halo"><tspan class="t-strong">{m.miss_title()}</tspan><tspan x={l.lx} dy="15">{l.text}</tspan></text>
			{/each}

			{#if last}<circle cx={last.p[0]} cy={last.p[1]} r="4.5" fill="var(--color-measured)" stroke="var(--color-surface)" stroke-width="2" />{/if}

			<!-- volume strip -->
			<text x={padL - 8} y={padT + plotH + axisB + 22} text-anchor="end">{m.volume()}</text>
			<text x={padL - 8} y={padT + plotH + axisB + 36} text-anchor="end" class="t-strong">{fmtUsd(vmax)}</text>
			<line x1={padL} x2={padL + pw} y1={volPath.base} y2={volPath.base} stroke="var(--color-axis)" />
			<path d={volPath.n} stroke="var(--color-muted)" stroke-width={bw} opacity="0.55" fill="none" />
			<path d={volPath.e} stroke="var(--color-event)" stroke-width={bw} opacity="0.9" fill="none" />

			{#if tip}
				<line x1={tip.p[0]} x2={tip.p[0]} y1={padT} y2={padT + plotH} stroke="var(--color-text)" opacity="0.5" />
				<circle cx={tip.p[0]} cy={tip.p[1]} r="5" fill="var(--color-measured)" stroke="var(--color-surface)" stroke-width="2" />
			{/if}
		</svg>
		{#if tip}
			<div class="tip" style="left:{Math.min(Math.max(tip.p[0] + 14, 4), w - 230)}px;top:{Math.max(padT + 6, Math.min(tip.p[1] - 40, padT + plotH - 110))}px">
				<b>{when(tip.r.t)}</b>
				{fmtGap(tip.r.gap / 100)} · {fmtBp(tip.r.gap, 1)}<br />
				{#if tip.r.base !== null}{m.tip_normal({ base: fmtGap(tip.r.base / 100), t: absPct(threshold / 100) })}<br />{/if}
				{pl('pools_n', tip.r.pools)} · {fmtUsd(tip.r.usd)}
			</div>
		{/if}
</div>

<div class="chartnote">
	<div class="legend">
		<span><i style="border-color:var(--color-measured)"></i>{m.legend_gap()}</span>
		<span><i class="box" style="background:color-mix(in oklab,var(--color-reference) 30%,transparent);box-shadow:inset 0 0 0 1px var(--color-reference)"></i>{m.legend_normal({ t: absPct(threshold / 100) })}{#if estimated}&nbsp;<span class="est">{m.est_normal()}</span>{/if}</span>
		{#if evs.length}<span><i class="box" style="background:var(--color-event)"></i>{m.legend_event()}</span>{/if}
		{#if missInView}<span><i class="dot" style="background:var(--color-surface);box-shadow:inset 0 0 0 2px var(--color-strain)"></i>{m.legend_miss()}</span>{/if}
	</div>
	<button type="button" class="linkbtn" aria-expanded={table} onclick={() => (table = !table)}>{table ? m.table_hide() : m.table_view()}</button>
</div>
{#if table}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="tableview" tabindex="0" role="region" aria-label={m.table_view()}>
		<table>
			<thead><tr><th>{m.col_hour()}</th><th class="r">{m.col_gap()}</th><th class="r">{m.col_normal()}</th><th class="r">{m.col_pools()}</th><th class="r">{m.col_traded()}</th></tr></thead>
			<tbody>
				{#each [...vis].reverse() as r (r.t)}
					<tr><td>{whenShort(r.t)}</td><td class="r">{fmtGap(r.gap / 100)}</td><td class="r">{r.base === null ? '—' : fmtGap(r.base / 100)}</td><td class="r">{r.pools}</td><td class="r">{fmtUsd(r.usd)}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	/* The box height is fixed per container width (the same breakpoint as `narrow`), so the server render and the re-measured
	   client render occupy the same space */
	.gc { container-type: inline-size; }
	svg { width: 100%; height: 428px; touch-action: pan-y; }
	@container (max-width: 559px) { svg { height: 378px; } }
	svg:focus-visible { outline-offset: 4px; }
</style>
