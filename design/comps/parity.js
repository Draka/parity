// Parity comps: sample data and the chart drawing used by every comp.
// Everything here is SAMPLE DATA, generated from a fixed seed so shots are reproducible.
// The SvelteKit build re-implements these as plain Svelte + SVG components fed by the data engine.

if (/dark/.test(location.search + location.hash)) document.documentElement.classList.add('dark');

const P = (window.P = {});
const NS = 'http://www.w3.org/2000/svg';
const MINUS = '−';

// "Now" for every comp: 3 Dec 2026, 20:00 UTC.
P.NOW = Date.UTC(2026, 11, 3, 20);
const HOUR = 3600e3;

/* ---------------- the zoned scale (one scale for every chart, never auto-fitted) ---------------- */
// Zone edges in % of |gap|; each zone gets a fixed share of the half-height (linear inside a zone).
P.EDGES = [0, 0.1, 0.5, 2, 6];
P.SHARE = [0, 0.34, 0.64, 0.86, 1];
P.ZONES = ['par', 'drift', 'strain', 'break'];
P.level = (v) => { const a = Math.abs(v); return a < 0.1 ? 'par' : a < 0.5 ? 'drift' : a < 2 ? 'strain' : 'break'; };
/** zoned offset from par, in units of the half-length (0..1), signed */
P.z = (v) => {
	const a = Math.min(Math.abs(v), P.EDGES[4]);
	let i = 0;
	while (i < 3 && a > P.EDGES[i + 1]) i++;
	const f = P.SHARE[i] + ((a - P.EDGES[i]) / (P.EDGES[i + 1] - P.EDGES[i])) * (P.SHARE[i + 1] - P.SHARE[i]);
	return Math.sign(v) * f;
};

/* ---------------- formatting ---------------- */
P.gap = (v, d = 2) => {
	const s = Math.abs(v).toFixed(d);
	if (Number(s) === 0) return (0).toFixed(d) + '%';
	return (v < 0 ? MINUS : '+') + s + '%';
};
P.bp = (v) => (Math.round(v * 100) === 0 ? '0 bp' : (v < 0 ? MINUS : '+') + Math.abs(Math.round(v * 100)) + ' bp');
P.LABEL = { par: 'Par', drift: 'Drift', strain: 'Strain', break: 'Break', event: 'Event', stale: 'Stale' };

/* ---------------- the = glyph: logo and severity mark ---------------- */
// par: aligned bars · drift: lower bar offset · strain: offset further · break / event: struck through (≠) · stale: dashed bars
P.glyph = (state, size = 14) => {
	const bar = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="2.6" rx="1.3" fill="currentColor"/>`;
	let body;
	if (state === 'par') body = bar(2, 4.2, 10) + bar(2, 8.2, 10);
	else if (state === 'drift') body = bar(1, 4.2, 10) + bar(3.5, 8.2, 10);
	else if (state === 'strain') body = bar(0, 4.2, 9.5) + bar(4.5, 8.2, 9.5);
	else if (state === 'stale') body = bar(2, 4.2, 4) + bar(8, 4.2, 4) + bar(2, 8.2, 4) + bar(8, 8.2, 4);
	else body = bar(2, 4.2, 10) + bar(2, 8.2, 10) + `<path d="M9.6 1.6 4.4 12.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`;
	return `<svg viewBox="0 0 14 14" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
};
P.chip = (state, text) => `<span class="sev sev-${state}">${P.glyph(state)}${text ?? P.LABEL[state]}</span>`;
P.logo = (size = 26) => `<svg viewBox="0 0 26 26" width="${size}" height="${size}" aria-hidden="true"><rect width="26" height="26" rx="7" fill="var(--color-text)"/><rect x="6" y="8.6" width="14" height="3.2" rx="1.6" fill="var(--color-background)"/><rect x="7.6" y="14.4" width="14" height="3.2" rx="1.6" fill="var(--color-background)"/></svg>`;

/* ---------------- sample data ---------------- */
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function normal(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }
/** hourly gap series (in %), oldest first, ending at `now` value */
P.series = (seed, { n = 720, mean = 0, sd = 0.02, phi = 0.93, now = mean, bumps = [] } = {}) => {
	const r = rng(seed);
	const out = [];
	let x = mean;
	for (let i = 0; i < n; i++) {
		x = mean + phi * (x - mean) + sd * Math.sqrt(1 - phi * phi) * normal(r);
		out.push(x);
	}
	const k = 18; // land exactly on the current value
	for (let i = 0; i < k; i++) { const w = (i + 1) / k; out[n - k + i] = out[n - k + i] * (1 - w) + now * w; }
	for (const b of bumps) for (let i = 0; i < b.v.length; i++) out[b.at + i] = b.v[i];
	return out;
};

const hoursAgo = (d, h) => n0(d, h); // helper for readability below
function n0(dayOfNov, hourUtc) { return Math.round((P.NOW - Date.UTC(2026, 10, dayOfNov, hourUtc)) / HOUR); }
/** index in a 720-point (30-day, hourly) series for a UTC date in November 2026 */
P.idx = (day, hour, n = 720) => n - 1 - hoursAgo(day, hour);

P.assets = [
	{ slug: 'usdc', t: 'USDC', name: 'USD Coin', group: 'USD', ref: 'USDT, as a pair', price: '1.0005 USDT', now: 0.05, mean: 0.07, sd: 0.03, liq: '$3.5M', pools: 3, s30: 97, s90: 96, last: null, seed: 11, T: 0.15 },
	{ slug: 'usdt', t: 'USDT', name: 'Tether USD', group: 'USD', ref: 'USDC, at par', price: '0.9995 USDC', now: -0.05, mean: -0.06, sd: 0.03, liq: '$3.5M', pools: 3, s30: 96, s90: 97, last: '14 Nov · 3 h', tier: 'depeg', seed: 12, T: 0.15 },
	{ slug: 'pyusd', t: 'PYUSD', name: 'PayPal USD', group: 'USD', ref: 'USDC, at par', price: '1.0001 USDC', now: 0.01, mean: 0, sd: 0.01, liq: '$17.9M', pools: 2, s30: 100, s90: 100, last: null, seed: 13, T: 0.15 },
	{ slug: 'usde', t: 'USDe', name: 'Ethena USDe', group: 'USD', ref: 'USDC, via PYUSD', price: '1.0020 USDC', now: 0.2, mean: 0.05, sd: 0.05, liq: '$5.1M', pools: 3, s30: 71, s90: 74, cov: 57, last: '30 Oct · 6 h', tier: 'minor', seed: 14, T: 0.15 },
	{ slug: 'eurc', t: 'EURC', name: 'Euro Coin', group: 'EUR', ref: 'Euro · 1.0810 USD', price: '$1.0784', now: -0.24, mean: -0.06, sd: 0.11, liq: '$0.43M', pools: 1, s30: 52, s90: 55, last: '31 Oct · 9 h', tier: 'minor', seed: 15, T: 0.4 },
	{ slug: 'cbbtc', t: 'cbBTC', name: 'Coinbase Wrapped BTC', group: 'BTC', ref: 'Bitcoin · $61,420', price: '$61,395', now: -0.04, mean: -0.02, sd: 0.04, liq: '$7.5M', pools: 4, s30: 95, s90: 94, last: null, seed: 16, T: 0.5 },
	{ slug: 'wbtc', t: 'WBTC', name: 'Wrapped BTC (Wormhole)', group: 'BTC', ref: 'Bitcoin · $61,420', price: '$61,346', now: -0.12, mean: -0.05, sd: 0.1, liq: '$1.3M', pools: 3, s30: 63, s90: 66, last: null, seed: 17, T: 0.5 },
	{ slug: 'jitosol', t: 'JitoSOL', name: 'Jito Staked SOL', group: 'SOL', ref: 'Fair value · 1.31481 SOL', price: '$90.15', now: -0.14, mean: -0.08, sd: 0.04, liq: '$5.6M', pools: 3, s30: 81, s90: 84, last: null, seed: 18, T: 0.15 },
	{ slug: 'msol', t: 'mSOL', name: 'Marinade Staked SOL', group: 'SOL', ref: 'Fair value · 1.42181 SOL', price: '$97.48', now: -0.15, mean: -0.15, sd: 0.05, liq: '$1.6M', pools: 2, s30: 47, s90: 52, last: '12 Oct · 2 h', tier: 'minor', seed: 19, T: 0.15 },
	{ slug: 'bsol', t: 'bSOL', name: 'BlazeStake Staked SOL', group: 'SOL', ref: 'Fair value · 1.32914 SOL', price: '$91.19', now: -0.08, mean: -0.08, sd: 0.025, liq: '$0.7M', pools: 2, s30: 88, s90: 86, cov: 40, est: true, last: null, seed: 20, T: 0.15 },
	{ slug: 'jupsol', t: 'JupSOL', name: 'Jupiter Staked SOL', group: 'SOL', ref: 'Fair value · 1.22277 SOL', price: '$83.88', now: -0.09, mean: -0.1, sd: 0.05, liq: '$0.4M', pools: 2, s30: 58, s90: 60, cov: 46, est: true, last: '29 Oct · 4 h', tier: 'minor', seed: 21, T: 0.15 },
	{ slug: 'inf', t: 'INF', name: 'Sanctum Infinity', group: 'SOL', ref: 'Fair value · 1.46738 SOL', price: '$100.53', now: -0.22, mean: -0.22, sd: 0.07, liq: '$0.12M', pools: 2, s30: 14, s90: 17, est: true, last: null, seed: 22, T: 0.25 },
];
P.GROUPS = { USD: 'US dollar stables', EUR: 'Euro stable', BTC: 'Wrapped bitcoin', SOL: 'Liquid-staked SOL' };
P.TIER = { minor: 'Minor event', depeg: 'Depeg', major: 'Major depeg' };
P.tierChip = (tier, text) => `<span class="sev ${tier === 'minor' ? 'sev-minor' : 'sev-event'}">${P.glyph('break')}${text ?? P.TIER[tier]}</span>`;

// Per-asset sample series, with the events the comps talk about.
P.seriesFor = (a, n = 720) => {
	const bumps = [];
	if (a.slug === 'usdt') bumps.push({ at: P.idx(14, 4, n), v: [-0.09, -0.21, -0.55, -0.62, -0.58, -0.17, -0.11, -0.08, -0.06] });
	if (a.slug === 'usdt') bumps.push({ at: P.idx(22, 11, n), v: [-0.04] });
	if (a.slug === 'jitosol') bumps.push({ at: P.idx(21, 13, n), v: [-0.1, -0.33, -0.11] });
	return P.series(a.seed * 7919, { n, mean: a.mean, sd: a.sd, now: a.now, bumps });
};
/** the rule's "normal": median of the previous 168 hourly closes */
P.baseline = (v, w = 168) => v.map((_, i) => { const s = v.slice(Math.max(0, i - w), Math.max(1, i)).slice().sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; });

/* ---------------- svg helpers ---------------- */
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
const txt = (s, attrs, parent) => { const t = el('text', attrs, parent); t.textContent = s; return t; };
P.el = el; P.txt = txt;
const zoneFill = (z) => (z === 'par' ? 'var(--color-surface)' : `var(--color-zone-${z})`);
P.zoneFill = zoneFill;
let _ctx;
P.measure = (s, font) => { _ctx ??= document.createElement('canvas').getContext('2d'); _ctx.font = font; return _ctx.measureText(s).width; };
const linePath = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');

/* ---------------- horizontal zoned bands (vertical value axis) ---------------- */
function bands(g, x, y0, w, h, { labels = false, ticks = false, tickX } = {}) {
	const mid = y0 + h / 2, half = h / 2;
	for (let i = 3; i >= 0; i--) {
		const z = P.ZONES[i];
		const top = mid - P.SHARE[i + 1] * half, bot = mid + P.SHARE[i + 1] * half;
		el('rect', { x, y: top, width: w, height: bot - top, fill: zoneFill(z) }, g);
	}
	for (const e of [0.1, 0.5, 2]) for (const s of [-1, 1]) {
		const yy = mid - P.z(s * e) * half;
		el('line', { x1: x, x2: x + w, y1: yy, y2: yy, stroke: 'var(--color-grid)', 'stroke-width': 1 }, g);
		if (ticks) txt((s < 0 ? MINUS : '+') + e.toFixed(2) + '%', { x: tickX ?? x - 8, y: yy + 4, 'text-anchor': 'end' }, g);
	}
	el('line', { x1: x, x2: x + w, y1: mid, y2: mid, stroke: 'var(--color-par-line)', 'stroke-width': 1, opacity: 0.55 }, g);
	if (ticks) txt('0', { x: tickX ?? x - 8, y: mid + 4, 'text-anchor': 'end', class: 't-strong' }, g);
	if (labels) {
		for (const [z, i] of [['drift', 1], ['strain', 2], ['break', 3]]) for (const s of [-1, 1]) {
			const a = P.SHARE[i], b = P.SHARE[i + 1];
			const yy = mid - s * ((a + b) / 2) * half;
			txt(P.LABEL[z], { x: x + w - 8, y: yy + 4, 'text-anchor': 'end', style: `fill:var(--color-${z}-ink);font-weight:700;font-size:11px` }, g);
		}
		txt('Par', { x: x + w - 8, y: mid - 6, 'text-anchor': 'end', style: 'fill:var(--color-muted);font-weight:700;font-size:11px' }, g);
	}
	return { mid, half, y: (v) => mid - P.z(v) * half };
}

/* ---------------- mini chart: 30 days, same zoned scale for every asset ---------------- */
P.mini = (host, values, { w = 180, h = 36, events = [], est = false } = {}) => {
	const svg = el('svg', { class: 'chart', width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: 'img' });
	const g = el('g', {}, svg);
	const s = bands(g, 0, 0, w, h);
	for (const e of events) {
		const x0 = (e.from / (values.length - 1)) * w, x1 = (e.to / (values.length - 1)) * w;
		el('rect', { x: Math.min(x0, w - 4) - 1.5, y: 0, width: Math.max(3, x1 - x0) + 3, height: h, fill: 'var(--color-event)', opacity: 0.85 }, g);
	}
	const step = Math.max(1, Math.floor(values.length / (w * 1.5)));
	const pts = [];
	for (let i = 0; i < values.length; i += step) pts.push([(i / (values.length - 1)) * w, s.y(values[i])]);
	pts.push([w, s.y(values.at(-1))]);
	el('path', { d: linePath(pts), fill: 'none', stroke: 'var(--color-measured)', 'stroke-width': 1.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: est ? 0.45 : 1 }, g);
	if (est) el('line', { x1: 0, x2: w - 6, y1: 1, y2: 1, stroke: 'var(--color-reference)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, g);
	el('circle', { cx: w, cy: s.y(values.at(-1)), r: 3, fill: 'var(--color-measured)', stroke: 'var(--color-surface)', 'stroke-width': 1.5 }, g);
	host.append(svg);
	return svg;
};

/* ---------------- the Parity ruler: all assets on one horizontal zoned axis ---------------- */
P.ruler = (host, assets, { lanes = 3, laneH = 22, axisH = 46, font = '700 13px "Atkinson Hyperlegible Next"', valFont = '400 13px "Atkinson Hyperlegible Next"' } = {}) => {
	const w = host.clientWidth;
	const above = lanes * laneH + 10, below = lanes * laneH + 10;
	const h = above + axisH + below + 26;
	const svg = el('svg', { class: 'chart', width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': 'All 12 assets on the zoned gap scale' });
	const g = el('g', {}, svg);
	const mid = w / 2, half = w / 2 - 1;
	const X = (v) => mid + P.z(v) * half;
	// vertical bands (symmetric: below par left, above par right)
	for (let i = 3; i >= 0; i--) {
		const z = P.ZONES[i];
		const l = mid - P.SHARE[i + 1] * half, r = mid + P.SHARE[i + 1] * half;
		el('rect', { x: l, y: 0, width: r - l, height: above + axisH + below, fill: zoneFill(z), rx: i === 3 ? 10 : 0 }, g);
	}
	const ay = above + axisH / 2;
	// zone names along the axis
	for (const [z, i] of [['drift', 1], ['strain', 2], ['break', 3]]) for (const s of [-1, 1]) {
		const c = mid + s * ((P.SHARE[i] + P.SHARE[i + 1]) / 2) * half;
		txt(P.LABEL[z], { x: c, y: ay + 18, 'text-anchor': 'middle', style: `fill:var(--color-${z}-ink);font-weight:700;font-size:11.5px` }, g);
	}
	txt('Par', { x: mid, y: ay + 18, 'text-anchor': 'middle', style: 'fill:var(--color-muted);font-weight:700;font-size:11.5px' }, g);
	el('line', { x1: 0, x2: w, y1: ay, y2: ay, stroke: 'var(--color-axis)', 'stroke-width': 1 }, g);
	el('line', { x1: mid, x2: mid, y1: 4, y2: above + axisH + below - 4, stroke: 'var(--color-par-line)', 'stroke-width': 1, opacity: 0.5 }, g);
	// boundary ticks under the figure
	const ty = above + axisH + below + 18;
	for (const e of [0.1, 0.5, 2]) for (const s of [-1, 1]) {
		const x = X(s * e);
		el('line', { x1: x, x2: x, y1: above + axisH + below, y2: above + axisH + below + 5, stroke: 'var(--color-axis)' }, g);
		txt((s < 0 ? MINUS : '+') + e.toFixed(2) + '%', { x, y: ty, 'text-anchor': 'middle' }, g);
	}
	txt('0', { x: mid, y: ty, 'text-anchor': 'middle', class: 't-strong' }, g);
	txt('below', { x: 4, y: ty, 'text-anchor': 'start' }, g);
	txt('above', { x: w - 4, y: ty, 'text-anchor': 'end' }, g);
	// label placement: alternate above / below, greedy lanes
	const sorted = [...assets].sort((a, b) => X(a.now) - X(b.now));
	const used = { up: Array(lanes).fill(-Infinity), down: Array(lanes).fill(-Infinity) };
	const placed = [];
	for (const a of sorted) {
		const x = X(a.now);
		const lw = P.measure(a.t, font) + 6 + P.measure(P.gap(a.now), valFont);
		let best = null;
		for (let lane = 0; lane < lanes && !best; lane++) for (const side of ['up', 'down']) {
			let lx = x - lw / 2;
			lx = Math.max(4, Math.min(w - lw - 4, lx));
			if (lx > used[side][lane] + 12) { best = { side, lane, lx }; break; }
		}
		best ??= { side: 'up', lane: lanes - 1, lx: x - lw / 2 };
		used[best.side][best.lane] = best.lx + lw;
		placed.push({ a, x, lw, ...best });
	}
	for (const p of placed) {
		const ly = p.side === 'up' ? above - 8 - p.lane * laneH : above + axisH + 18 + p.lane * laneH;
		const ey = p.side === 'up' ? ly + 5 : ly - 13;
		el('line', { x1: p.x, x2: p.x, y1: ay, y2: ey, stroke: 'var(--color-text)', 'stroke-width': 1, opacity: 0.35 }, g);
		const a = el('a', { href: `asset-${p.a.slug}.html` }, g);
		const t = txt('', { x: p.lx, y: ly, class: 'halo' }, a);
		const t1 = el('tspan', { class: 't-strong', style: 'font-size:13px' }, t); t1.textContent = p.a.t;
		const t2 = el('tspan', { dx: 6, style: 'font-size:13px;fill:var(--color-text)' }, t); t2.textContent = P.gap(p.a.now);
	}
	for (const p of placed) el('circle', { cx: p.x, cy: ay, r: 6, fill: 'var(--color-measured)', stroke: zoneFill(P.level(p.a.now)), 'stroke-width': 2.5 }, g);
	host.append(svg);
	return svg;
};

/* ---------------- the ruler, vertical (phones): above par up, below par down ---------------- */
P.rulerV = (host, assets, { h = 460 } = {}) => {
	const w = host.clientWidth, padT = 22, padB = 22, ph = h - padT - padB;
	const svg = el('svg', { class: 'chart', width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': 'All 12 assets on the zoned gap scale' });
	const g = el('g', {}, svg);
	const bx = 54, ax = 84, lx = 118;
	const s = bands(g, bx, padT, w - bx, ph, { ticks: true, tickX: bx - 6 });
	for (const [z, i] of [['drift', 1], ['strain', 2], ['break', 3]]) for (const sg of [-1, 1]) {
		const yy = s.mid - sg * ((P.SHARE[i] + P.SHARE[i + 1]) / 2) * s.half;
		txt(P.LABEL[z], { x: w - 8, y: yy + 4, 'text-anchor': 'end', style: `fill:var(--color-${z}-ink);font-weight:700;font-size:11px` }, g);
	}
	txt('above', { x: bx - 6, y: padT - 8, 'text-anchor': 'end' }, g);
	txt('below', { x: bx - 6, y: h - 6, 'text-anchor': 'end' }, g);
	el('line', { x1: ax, x2: ax, y1: padT, y2: padT + ph, stroke: 'var(--color-axis)' }, g);
	const items = assets.map((a) => ({ a, y: s.y(a.now) })).sort((p, q) => p.y - q.y);
	const gapY = 17;
	let prev = -Infinity;
	for (const it of items) { it.ly = Math.max(it.y, prev + gapY); prev = it.ly; }
	const over = items.at(-1).ly - (padT + ph - 4);
	if (over > 0) { let next = Infinity; for (let k = items.length - 1; k >= 0; k--) { items[k].ly = Math.min(items[k].ly - over, next - gapY); next = items[k].ly; } }
	for (const it of items) {
		el('path', { d: `M${ax} ${it.y}H${ax + 14}L${lx - 6} ${it.ly}`, fill: 'none', stroke: 'var(--color-text)', opacity: 0.35 }, g);
		const t = txt('', { x: lx, y: it.ly + 4, class: 'halo' }, g);
		const a1 = el('tspan', { class: 't-strong', style: 'font-size:12.5px' }, t); a1.textContent = it.a.t;
		const a2 = el('tspan', { dx: 6, style: 'font-size:12.5px;fill:var(--color-text)' }, t); a2.textContent = P.gap(it.a.now);
	}
	for (const it of items) el('circle', { cx: ax, cy: it.y, r: 5, fill: 'var(--color-measured)', stroke: zoneFill(P.level(it.a.now)), 'stroke-width': 2 }, g);
	host.append(svg);
	return svg;
};

/* ---------------- full gap chart (asset page) ---------------- */
// opts: values (hourly), start (ms of first point), events [{from,to,id,label,sev}], wicks [{i,v,label}], misses [{i,label}],
// tip {i}, volume [] (optional strip), xTicks [{ms,label}], w, h
P.gapChart = (host, o) => {
	const w = o.w ?? host.clientWidth;
	const padL = o.padL ?? 58, padR = o.padR ?? 64, padT = o.events?.length || o.estUntil ? 34 : 14, plotH = o.h ?? 280, volH = o.volume ? 54 : 0, axisB = 26;
	const pw = w - padL - padR;
	const H = padT + plotH + axisB + (volH ? volH + 14 : 0);
	const svg = el('svg', { class: 'chart', width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: 'img', 'aria-label': o.aria ?? 'Gap over time' });
	const g = el('g', {}, svg);
	const s = bands(g, padL, padT, pw, plotH, { labels: true, ticks: true });
	const n = o.values.length;
	const X = (i) => padL + (i / (n - 1)) * pw;
	// x ticks
	for (const t of o.xTicks ?? []) {
		const x = padL + ((t.ms - o.start) / ((n - 1) * HOUR)) * pw;
		el('line', { x1: x, x2: x, y1: padT + plotH, y2: padT + plotH + 5, stroke: 'var(--color-axis)' }, g);
		txt(t.label, { x, y: padT + plotH + 19, 'text-anchor': 'middle' }, g);
	}
	// events: bracket across the plot + label above
	for (const e of o.events ?? []) {
		const x0 = X(e.from), x1 = X(e.to), ww = Math.max(8, x1 - x0), cx = (x0 + x1) / 2;
		el('rect', { x: cx - ww / 2, y: padT, width: ww, height: plotH, fill: 'var(--color-event)', opacity: 0.13 }, g);
		el('rect', { x: cx - ww / 2, y: padT - 4, width: ww, height: 4, fill: 'var(--color-event)', rx: 1 }, g);
		const lab = txt('', { x: cx, y: padT - 10, 'text-anchor': e.anchor ?? 'middle' }, g);
		const a = el('tspan', { class: 't-strong' }, lab); a.textContent = e.id;
		const b = el('tspan', { dx: 6 }, lab); b.textContent = e.label;
	}
	// misses (crossed the threshold, failed the rule)
	for (const m of o.misses ?? []) {
		const x = X(m.i), y = s.y(o.values[m.i]);
		el('circle', { cx: x, cy: y, r: 5.5, fill: 'var(--color-surface)', stroke: 'var(--color-strain)', 'stroke-width': 2 }, g);
		const left = x > padL + pw * 0.6, lx = left ? x - (m.dx ?? 12) : x + (m.dx ?? 12), ly = y + (m.dy ?? 22);
		el('line', { x1: left ? x - 3 : x + 3, y1: y + 4, x2: left ? lx + 2 : lx - 2, y2: ly - 10, stroke: 'var(--color-text)', opacity: 0.4 }, g);
		const t = txt('', { x: lx, y: ly, 'text-anchor': left ? 'end' : 'start' }, g);
		const a = el('tspan', { class: 't-strong' }, t); a.textContent = m.title;
		const b = el('tspan', { x: lx, dy: 15 }, t); b.textContent = m.label;
		t.setAttribute('class', 'halo');
	}
	// line
	const pts = o.values.map((v, i) => [X(i), s.y(v)]);
	if (o.base) {
		// the rule's normal range: own 7-day median ± threshold (pencil: derived, not traded)
		const up = o.base.map((b, i) => [X(i), s.y(b + o.T)]), dn = o.base.map((b, i) => [X(i), s.y(b - o.T)]);
		el('path', { d: linePath(up) + linePath(dn.slice().reverse()).replace('M', 'L') + 'Z', fill: "var(--color-reference)", opacity: 0.1 }, g);
		el('path', { d: linePath(up), fill: 'none', stroke: 'var(--color-reference)', 'stroke-width': 1, opacity: 0.7 }, g);
		el('path', { d: linePath(dn), fill: 'none', stroke: 'var(--color-reference)', 'stroke-width': 1, opacity: 0.7 }, g);
		el('path', { d: linePath(o.base.map((b, i) => [X(i), s.y(b)])), fill: 'none', stroke: 'var(--color-reference)', 'stroke-width': 1.5 }, g);
	}
	const cut = o.estUntil ?? 0;
	if (cut) {
		// derived from an estimated reference: same ink, lighter, and bracketed with the pencil dash along the top
		el('path', { d: linePath(pts.slice(0, cut + 1)), fill: 'none', stroke: 'var(--color-measured)', 'stroke-width': o.lineW ?? 1.6, 'stroke-linejoin': 'round', opacity: 0.45 }, g);
		el('line', { x1: X(0), x2: X(cut) - 3, y1: padT - 4, y2: padT - 4, stroke: 'var(--color-reference)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, g);
		el('line', { x1: X(cut) + 3, x2: X(n - 1), y1: padT - 4, y2: padT - 4, stroke: 'var(--color-reference)', 'stroke-width': 2 }, g);
		el('line', { x1: X(cut), x2: X(cut), y1: padT - 8, y2: padT + plotH, stroke: 'var(--color-reference)', 'stroke-width': 1, 'stroke-dasharray': '2 3' }, g);
		txt(o.estLabel ?? 'Reference estimated', { x: X(cut) - 8, y: padT - 12, 'text-anchor': 'end', style: 'fill:var(--color-reference-ink);font-weight:700' }, g);
		txt(o.measLabel ?? 'Measured', { x: X(cut) + 8, y: padT - 12, 'text-anchor': 'start', style: 'fill:var(--color-text);font-weight:700' }, g);
	}
	el('path', { d: linePath(pts.slice(cut)), fill: 'none', stroke: 'var(--color-measured)', 'stroke-width': o.lineW ?? 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
	if (o.dots) for (const p of pts) el('circle', { cx: p[0], cy: p[1], r: 3.5, fill: 'var(--color-measured)', stroke: 'var(--color-surface)', 'stroke-width': 1.5 }, g);
	// wicks: an intra-hour low that never made a close
	for (const k of o.wicks ?? []) {
		const x = X(k.i), y = s.y(k.v), yc = s.y(o.values[k.i]);
		el('line', { x1: x, x2: x, y1: yc, y2: y, stroke: 'var(--color-reference)', 'stroke-width': 1.5, 'stroke-dasharray': '2 3' }, g);
		el('path', { d: `M${x} ${y - 5}l5 5-5 5-5-5z`, fill: 'var(--color-surface)', stroke: 'var(--color-reference)', 'stroke-width': 1.75 }, g);
		const left = x > padL + pw * 0.55, tx = left ? x - 10 : x + 10, anc = left ? 'end' : 'start';
		const t = txt('', { x: tx, y: y - 4, 'text-anchor': anc, class: 'halo' }, g);
		const a = el('tspan', { class: 't-strong' }, t); a.textContent = k.title;
		const b = el('tspan', { x: tx, dy: 15 }, t); b.textContent = k.label;
	}
	// current value marker at the right edge
	const last = pts.at(-1);
	el('circle', { cx: last[0], cy: last[1], r: 4.5, fill: 'var(--color-measured)', stroke: 'var(--color-surface)', 'stroke-width': 2 }, g);
	// volume strip
	if (o.volume) {
		const vy = padT + plotH + axisB + 10, max = Math.max(...o.volume);
		txt('Volume', { x: padL - 8, y: vy + 12, 'text-anchor': 'end' }, g);
		if (o.volMax) txt(o.volMax, { x: padL - 8, y: vy + 26, 'text-anchor': 'end', class: 't-strong' }, g);
		el('line', { x1: padL, x2: padL + pw, y1: vy + volH, y2: vy + volH, stroke: 'var(--color-axis)' }, g);
		const bw = Math.max(1, pw / n - 1.2);
		o.volume.forEach((v, i) => {
			const hh = Math.max(1, (v / max) * volH);
			const inEvent = (o.events ?? []).some((e) => i >= e.from && i <= e.to);
			el('rect', { x: X(i) - bw / 2, y: vy + volH - hh, width: bw, height: hh, rx: Math.min(2, bw / 2), fill: inEvent ? 'var(--color-event)' : 'var(--color-muted)', opacity: inEvent ? 0.9 : 0.55 }, g);
		});
		if (o.volLabel) txt(o.volLabel, { x: padL + pw + 8, y: vy + 12, 'text-anchor': 'start' }, g);
	}
	// pinned tooltip (the hover state, shown for the comp)
	if (o.tip) {
		const i = o.tip.i, x = X(i), y = s.y(o.values[i]);
		el('line', { x1: x, x2: x, y1: padT, y2: padT + plotH, stroke: 'var(--color-text)', 'stroke-width': 1, opacity: 0.5 }, g);
		el('circle', { cx: x, cy: y, r: 5, fill: 'var(--color-measured)', stroke: 'var(--color-surface)', 'stroke-width': 2 }, g);
		const lines = o.tip.lines;
		const tw = Math.max(...lines.map((l) => P.measure(l, '600 12px "Atkinson Hyperlegible Next"'))) + 22, th = 16 * lines.length + 14;
		let tx = x + 14; if (tx + tw > padL + pw) tx = x - 14 - tw;
		const ty = Math.min(Math.max(padT + 6, y - th / 2), padT + plotH - th - 6);
		const tg = el('g', {}, g);
		el('rect', { x: tx, y: ty, width: tw, height: th, rx: 7, fill: 'var(--color-surface)', stroke: 'var(--color-border)', style: 'filter: drop-shadow(0 6px 14px rgb(0 0 0 / .16))' }, tg);
		lines.forEach((l, k) => txt(l, { x: tx + 11, y: ty + 21 + k * 16, style: k === 0 ? 'fill:var(--color-text);font-weight:750;font-size:13px' : 'font-size:12px' }, tg));
	}
	host.append(svg);
	return { svg, X, y: s.y };
};

/* ---------------- LST: market price vs on-chain fair value (in SOL) ---------------- */
P.fairChart = (host, o) => {
	const w = o.w ?? host.clientWidth, padL = o.padL ?? 62, padR = o.padR ?? 86, padT = 14, plotH = o.h ?? 200, axisB = 26;
	const pw = w - padL - padR, H = padT + plotH + axisB;
	const svg = el('svg', { class: 'chart', width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: 'img', 'aria-label': o.aria });
	const g = el('g', {}, svg);
	const n = o.market.length;
	const X = (i) => padL + (i / (n - 1)) * pw;
	const Y = (v) => padT + plotH - ((v - o.min) / (o.max - o.min)) * plotH;
	for (let v = o.min; v <= o.max + 1e-9; v += o.step) {
		el('line', { x1: padL, x2: padL + pw, y1: Y(v), y2: Y(v), stroke: 'var(--color-grid)' }, g);
		txt(v.toFixed(3), { x: padL - 8, y: Y(v) + 4, 'text-anchor': 'end' }, g);
	}
	for (const t of o.xTicks) {
		const x = padL + ((t.ms - o.start) / ((n - 1) * HOUR)) * pw;
		el('line', { x1: x, x2: x, y1: padT + plotH, y2: padT + plotH + 5, stroke: 'var(--color-axis)' }, g);
		txt(t.label, { x, y: padT + plotH + 19, 'text-anchor': 'middle' }, g);
	}
	// fair value: a step per epoch. Measured epochs (read from the stake pool account) are solid with filled dots;
	// epochs before collection started are estimated from the pool's yield: dashed, hollow dots.
	const ep = o.epochs; // [{i, v}] epoch starts, oldest first
	for (let k = 0; k < ep.length; k++) {
		const i0 = ep[k].i, i1 = k + 1 < ep.length ? ep[k + 1].i : n - 1, meas = i0 >= o.measuredFrom;
		const d = `M${X(i0)} ${Y(ep[k].v)}H${X(i1)}` + (k + 1 < ep.length ? `V${Y(ep[k + 1].v)}` : '');
		el('path', { d, fill: 'none', stroke: 'var(--color-reference)', 'stroke-width': 2, 'stroke-dasharray': meas ? 'none' : '5 4', 'stroke-linejoin': 'round' }, g);
	}
	const pts = o.market.map((v, i) => [X(i), Y(v)]);
	el('path', { d: linePath(pts), fill: 'none', stroke: 'var(--color-measured)', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, g);
	for (const e of ep) {
		const meas = e.i >= o.measuredFrom;
		el('circle', { cx: X(e.i), cy: Y(e.v), r: 4, fill: meas ? 'var(--color-reference)' : 'var(--color-surface)', stroke: meas ? 'var(--color-surface)' : 'var(--color-reference)', 'stroke-width': meas ? 2 : 1.75 }, g);
	}
	el('circle', { cx: X(n - 1), cy: Y(o.fairNow), r: 4.5, fill: 'var(--color-reference)', stroke: 'var(--color-surface)', 'stroke-width': 2 }, g);
	el('circle', { cx: X(n - 1), cy: Y(o.market.at(-1)), r: 4.5, fill: 'var(--color-measured)', stroke: 'var(--color-surface)', 'stroke-width': 2 }, g);
	if (o.measuredFrom > 0) {
		const cx = X(o.measuredFrom);
		el('line', { x1: cx, x2: cx, y1: padT, y2: padT + plotH, stroke: 'var(--color-reference)', 'stroke-width': 1, 'stroke-dasharray': '2 3' }, g);
		txt('Estimated from yield', { x: cx - 8, y: padT + 12, 'text-anchor': 'end', style: 'fill:var(--color-reference-ink);font-weight:700' }, g);
		txt('Read on-chain', { x: cx + 8, y: padT + 12, 'text-anchor': 'start', style: 'fill:var(--color-text);font-weight:700' }, g);
	}
	if (o.accrual) {
		// rewards accrue inside an epoch but the account only updates at its end: the slope since the last read is an estimate
		const le = ep.at(-1), ve = le.v * (1 + o.accrual);
		el('line', { x1: X(le.i), y1: Y(le.v), x2: X(n - 1), y2: Y(ve), stroke: 'var(--color-reference)', 'stroke-width': 2, 'stroke-dasharray': '4 3', 'stroke-linecap': 'round' }, g);
		el('circle', { cx: X(n - 1), cy: Y(ve), r: 4, fill: 'var(--color-surface)', stroke: 'var(--color-reference)', 'stroke-width': 1.75 }, g);
		txt('est.', { x: X(n - 1) - 6, y: Y(ve) - 9, 'text-anchor': 'end', class: 'halo', style: 'fill:var(--color-reference-ink);font-weight:700' }, g);
	}
	// end labels
	const l1 = txt('', { x: padL + pw + 10, y: Y(o.fairNow) - 4 }, g);
	const a = el('tspan', { class: 't-strong' }, l1); a.textContent = o.fairNow.toFixed(5);
	const b = el('tspan', { x: padL + pw + 10, dy: 14 }, l1); b.textContent = 'fair value';
	const l2 = txt('', { x: padL + pw + 10, y: Y(o.market.at(-1)) + 14 }, g);
	const c = el('tspan', { class: 't-strong' }, l2); c.textContent = o.market.at(-1).toFixed(5);
	const d = el('tspan', { x: padL + pw + 10, dy: 14 }, l2); d.textContent = 'market';
	host.append(svg);
};

P.dayTicks = (start, n, days, fmt = (d) => d.getUTCDate() + ' ' + d.toLocaleString('en', { month: 'short', timeZone: 'UTC' })) => {
	const out = [];
	for (let k = 0; k < 40; k++) {
		const ms = Date.UTC(2026, 10, 1) + k * days * 24 * HOUR + 0;
		if (ms >= start && ms <= start + (n - 1) * HOUR) out.push({ ms, label: fmt(new Date(ms)) });
	}
	return out;
};
P.HOUR = HOUR;
P.ready = (fn) => (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(() => fn()));

/* ---------------- embeddable badges (standalone SVG: colours are literal, no CSS variables) ---------------- */
P.BADGE = {
	light: { bg: '#ffffff', border: '#d9dfe8', text: '#141a33', muted: '#545c78', grid: '#e8ecf2', par: '#e6eaf1', measured: '#3a4cc4', head: '#141a33', onHead: '#ffffff',
		zone: { par: '#ffffff', drift: '#faf1c8', strain: '#fbe0cc', break: '#f7d5e3' }, ink: { par: '#545c78', drift: '#6b4f00', strain: '#8a3d00', break: '#8c1046', stale: '#6b7186' }, event: '#991451', onEvent: '#ffffff' },
	dark: { bg: '#151a2e', border: '#262c44', text: '#e7eaf6', muted: '#9aa1bd', grid: '#1e2339', par: '#232a44', measured: '#7b8af0', head: '#e7eaf6', onHead: '#151a2e',
		zone: { par: '#151a2e', drift: '#2e2a14', strain: '#36231a', break: '#3d1a30' }, ink: { par: '#9aa1bd', drift: '#e3c063', strain: '#f0a070', break: '#f28dbd', stale: '#8a91aa' }, event: '#dd5f9d', onEvent: '#20081a' },
};
const FONT = `font-family="Atkinson Hyperlegible Next, Verdana, sans-serif"`;
const glyphAt = (state, x, y, color, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" color="${color}">${P.glyph(state === 'event' ? 'break' : state, 14).replace(/<\/?svg[^>]*>/g, '')}</g>`;
function miniStr(values, x, y, w, h, C, { events = [], stale = false } = {}) {
	const mid = y + h / 2, half = h / 2;
	let out = '';
	for (let i = 3; i >= 0; i--) { const z = P.ZONES[i]; const t = mid - P.SHARE[i + 1] * half; out += `<rect x="${x}" y="${t.toFixed(1)}" width="${w}" height="${(2 * P.SHARE[i + 1] * half).toFixed(1)}" fill="${C.zone[z]}"/>`; }
	out += `<line x1="${x}" x2="${x + w}" y1="${mid}" y2="${mid}" stroke="${C.text}" stroke-opacity=".45"/>`;
	for (const e of events) { const x0 = x + (e.from / (values.length - 1)) * w, x1 = x + (e.to / (values.length - 1)) * w; out += `<rect x="${(x0 - 1.5).toFixed(1)}" y="${y}" width="${Math.max(3, x1 - x0 + 3).toFixed(1)}" height="${h}" fill="${C.event}"/>`; }
	const step = Math.max(1, Math.floor(values.length / (w * 1.4)));
	const pts = [];
	for (let i = 0; i < values.length; i += step) pts.push([x + (i / (values.length - 1)) * w, mid - P.z(values[i]) * half]);
	pts.push([x + w, mid - P.z(values.at(-1)) * half]);
	out += `<path d="${linePath(pts)}" fill="none" stroke="${stale ? C.muted : C.measured}" stroke-width="1.5" stroke-linejoin="round"${stale ? ' stroke-dasharray="3 2"' : ''}/>`;
	const lp = pts.at(-1);
	out += `<circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="2.8" fill="${stale ? C.bg : C.measured}" stroke="${stale ? C.muted : C.bg}" stroke-width="1.5"/>`;
	return out;
}
/**
 * kind: 'inline' (20 px tall) | 'card' (300×84) | 'chart' (560×220)
 * b: { t, vs, gap, state: 'par'|'drift'|'strain'|'event'|'stale', note, values, events, title }
 */
P.badge = (kind, b, theme = 'light') => {
	const C = P.BADGE[theme];
	const st = b.state, lv = st === 'event' ? 'break' : st === 'stale' ? 'stale' : st;
	const stateText = { par: 'par', drift: 'drift', strain: 'strain', event: 'event', stale: 'stale' }[st];
	const gapText = st === 'stale' ? b.gapStale : P.gap(b.gap);
	if (kind === 'inline') {
		const f = '700 11px "Atkinson Hyperlegible Next"';
		const lw = 8 + 14 + 5 + P.measure(b.t, f) + 8;
		const rt = gapText + '  ' + (st === 'stale' ? b.note : stateText);
		const rw = 8 + 14 + 4 + P.measure(rt, f) + 9;
		const W = Math.ceil(lw + rw);
		const fill = st === 'event' ? C.event : st === 'stale' ? C.bg : st === 'par' ? C.par : C.zone[st];
		const ink = st === 'event' ? C.onEvent : C.ink[lv];
		return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="20" viewBox="0 0 ${W} 20" role="img" aria-label="${b.title}"><title>${b.title}</title>
<clipPath id="r${b.t}${st}${theme}"><rect width="${W}" height="20" rx="4"/></clipPath><g clip-path="url(#r${b.t}${st}${theme})">
<rect width="${lw.toFixed(1)}" height="20" fill="${C.head}"/><rect x="${lw.toFixed(1)}" width="${rw.toFixed(1)}" height="20" fill="${fill}"/></g>
${st === 'stale' ? `<rect x="${(lw + 0.5).toFixed(1)}" y=".5" width="${(rw - 1).toFixed(1)}" height="19" rx="3.5" fill="none" stroke="${C.border}" stroke-dasharray="3 2"/>` : ''}
${glyphAt('par', 7, 3, C.onHead)}
<text x="${8 + 14 + 5}" y="14" ${FONT} font-size="11" font-weight="700" fill="${C.onHead}">${b.t}</text>
${glyphAt(lv, lw + 7, 3, ink)}
<text x="${(lw + 8 + 14 + 4).toFixed(1)}" y="14" ${FONT} font-size="11" font-weight="700" fill="${ink}" xml:space="preserve" style="font-variant-numeric:tabular-nums">${rt}</text></svg>`;
	}
	const chipW = (s) => 14 + 5 + P.measure(s, '700 11px "Atkinson Hyperlegible Next"') + 14;
	const chip = (x, y) => {
		const label = { par: 'Par', drift: 'Drift', strain: 'Strain', event: 'Event', stale: 'Stale' }[st];
		const w = chipW(label);
		const fill = st === 'event' ? C.event : st === 'stale' ? C.bg : st === 'par' ? C.par : C.zone[st];
		const ink = st === 'event' ? C.onEvent : C.ink[lv];
		return `<g transform="translate(${(x - w).toFixed(1)} ${y})"><rect width="${w.toFixed(1)}" height="20" rx="4" fill="${fill}"${st === 'stale' ? ` stroke="${C.border}"` : ''}/>${glyphAt(lv, 6, 3, ink)}<text x="24" y="14" ${FONT} font-size="11" font-weight="700" fill="${ink}">${label}</text></g>`;
	};
	if (kind === 'card') {
		const W = 300, H = 84;
		return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${b.title}"><title>${b.title}</title>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="8" fill="${C.bg}" stroke="${C.border}"/>
<text x="14" y="25" ${FONT} font-size="14" font-weight="800" fill="${C.text}">${b.t}<tspan dx="7" font-size="11" font-weight="400" fill="${C.muted}">${b.vs}</tspan></text>
${chip(W - 12, 11)}
<text x="14" y="59" ${FONT} font-size="24" font-weight="800" fill="${st === 'stale' ? C.muted : C.text}" letter-spacing="-.4">${gapText}</text>
${miniStr(b.values, 124, 39, 162, 26, C, { events: b.events, stale: st === 'stale' })}
<text x="14" y="76" ${FONT} font-size="9.5" fill="${C.muted}">${b.note}</text>
<text x="${W - 14}" y="76" ${FONT} font-size="9.5" fill="${C.muted}" text-anchor="end">30 days · Parity</text></svg>`;
	}
	// chart
	const W = 560, H = 220, px = 54, pw = W - px - 16, py = 52, ph = 128;
	let ticks = '';
	const mid = py + ph / 2, half = ph / 2;
	for (const e of [0.1, 0.5]) for (const sg of [-1, 1]) { const yy = mid - P.z(sg * e) * half; ticks += `<text x="${px - 6}" y="${(yy + 3.5).toFixed(1)}" ${FONT} font-size="9.5" fill="${C.muted}" text-anchor="end">${(sg < 0 ? MINUS : '+') + e.toFixed(2)}%</text>`; }
	ticks += `<text x="${px - 6}" y="${mid + 3.5}" ${FONT} font-size="9.5" font-weight="700" fill="${C.text}" text-anchor="end">0</text>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${b.title}"><title>${b.title}</title>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="${C.bg}" stroke="${C.border}"/>
<text x="16" y="32" ${FONT} font-size="17" font-weight="800" fill="${C.text}">${b.t}<tspan dx="8" font-size="17" font-weight="800" fill="${st === 'stale' ? C.muted : C.text}">${gapText}</tspan><tspan dx="10" font-size="11.5" font-weight="400" fill="${C.muted}">${b.vs}, last 30 days</tspan></text>
${chip(W - 16, 17)}
${ticks}
${miniStr(b.values, px, py, pw, ph, C, { events: b.events, stale: st === 'stale' })}
<text x="16" y="${H - 14}" ${FONT} font-size="10" fill="${C.muted}">${b.note}</text>
<text x="${W - 16}" y="${H - 14}" ${FONT} font-size="10" fill="${C.muted}" text-anchor="end">Parity · data: CoinGecko, Solana</text></svg>`;
};
