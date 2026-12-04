// Standalone SVG badges and charts for other people's pages. Literal colours (no CSS variables), light by default, dark on request.
// Text is set in Atkinson Hyperlegible Next with a system fallback; because an <img> cannot load our fonts, every run of text carries
// `textLength`, computed from per-character widths of the face, so it keeps its box whatever font ends up drawing it.
// Pure: no network, no clock. The routes feed it from the service.
import { SHARE, ZONES, z } from '#lib/charts/zones.js';
import { shownAbsBp } from '#lib/peg/math.js';

export const BADGE_COLORS = {
	light: { bg: '#ffffff', border: '#d9dfe8', text: '#141a33', muted: '#545c78', par: '#e6eaf1', measured: '#3a4cc4', head: '#141a33', onHead: '#ffffff', ref: '#857a62',
		zone: { par: '#ffffff', drift: '#faf1c8', strain: '#fbe0cc', break: '#f7d5e3' }, ink: { par: '#545c78', drift: '#6b4f00', strain: '#8a3d00', break: '#8c1046', stale: '#6b7186' }, event: '#991451', onEvent: '#ffffff' },
	dark: { bg: '#151a2e', border: '#262c44', text: '#e7eaf6', muted: '#9aa1bd', par: '#232a44', measured: '#7b8af0', head: '#e7eaf6', onHead: '#151a2e', ref: '#a89c80',
		zone: { par: '#151a2e', drift: '#2e2a14', strain: '#36231a', break: '#3d1a30' }, ink: { par: '#9aa1bd', drift: '#e3c063', strain: '#f0a070', break: '#f28dbd', stale: '#8a91aa' }, event: '#dd5f9d', onEvent: '#20081a' }
};
const FONT = `font-family="Atkinson Hyperlegible Next, Verdana, Helvetica, Arial, sans-serif"`;
const MINUS = '−';

/** @param {string} s */
export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Width of a run of text in px: advance widths of Atkinson Hyperlegible Next in em (rounded), bold a little wider. @param {string} s @param {number} size @param {boolean} [bold] */
export function tw(s, size, bold = false) {
	let em = 0;
	for (const ch of s) {
		if (ch === ' ') em += 0.27;
		else if (/[0-9]/.test(ch)) em += 0.6;
		else if (/[iltj.,:;'|!]/.test(ch)) em += 0.29;
		else if (/[frI()\-−\/]/.test(ch)) em += 0.38;
		else if (/[mwMW]/.test(ch)) em += 0.86;
		else if (/[A-Z%+=×·]/.test(ch)) em += 0.66;
		else em += 0.55;
	}
	return em * size * (bold ? 1.05 : 1);
}

/** A text element that keeps exactly the width `tw` predicts. @param {string} s @param {{ x: number, y: number, size: number, fill: string, weight?: number, anchor?: 'start' | 'end' | 'middle', spacing?: number }} o */
function text(s, { x, y, size, fill, weight = 400, anchor = 'start', spacing }) {
	const w = tw(s, size, weight >= 700);
	return `<text x="${x.toFixed(1)}" y="${y}" ${FONT} font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" textLength="${w.toFixed(1)}" lengthAdjust="spacingAndGlyphs"${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(s)}</text>`;
}

/** "−0.14%": two decimals, rounded like every other surface (whole bp, half away from zero). @param {number} pct */
export function gapText(pct) {
	const n = shownAbsBp(pct * 100);
	return n === 0 ? '0.00%' : (pct < 0 ? MINUS : '+') + (n / 100).toFixed(2) + '%';
}

/** @param {'par' | 'drift' | 'strain' | 'break' | 'event' | 'stale' | 'basis'} state @param {number} x @param {number} y @param {string} color @param {number} [s] */
function glyph(state, x, y, color, s = 1) {
	const bar = (/** @type {number} */ bx, /** @type {number} */ by, /** @type {number} */ w) => `<rect x="${bx}" y="${by}" width="${w}" height="2.6" rx="1.3" fill="${color}"/>`;
	let body;
	if (state === 'par' || state === 'basis') body = bar(2, 4.2, 10) + bar(2, 8.2, 10);
	else if (state === 'drift') body = bar(1, 4.2, 10) + bar(3.5, 8.2, 10);
	else if (state === 'strain') body = bar(0, 4.2, 9.5) + bar(4.5, 8.2, 9.5);
	else if (state === 'stale') body = bar(2, 4.2, 4) + bar(8, 4.2, 4) + bar(2, 8.2, 4) + bar(8, 8.2, 4);
	else body = bar(2, 4.2, 10) + bar(2, 8.2, 10) + `<path d="M9.6 1.6 4.4 12.4" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
	return `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
}

/** @param {(readonly [number, number] | null)[]} pts */
const path = (pts) => {
	let d = '';
	let pen = false;
	for (const p of pts) {
		if (!p) pen = false;
		else (d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`), (pen = true);
	}
	return d;
};

/**
 * @typedef {object} BadgeData
 * @property {string} symbol
 * @property {string} vs reference in words, e.g. "vs fair value", "vs USDT, pair"
 * @property {number | null} gap percent, null when there is no reading
 * @property {'par' | 'drift' | 'strain' | 'break' | 'event' | 'stale' | 'basis'} state precedence already applied: stale > event > (pair basis) > zone
 * @property {[number, number, (number | null)?][]} spark [unix s, gap bp, 7-day normal bp]
 * @property {{ start: number, end: number }[]} events
 * @property {string} note one line under the chart: time, or the open event
 * @property {string} stale age text for the stale state ("3 h 12 m")
 * @property {string} title full reading for <title> and aria-label
 * @property {number} days
 * @property {number | null} [T] the asset's threshold in bp (draws the normal band on the chart)
 * @property {boolean} [estimated] the fair-value history is a back-projection
 */

/** Mini chart on the shared zoned scale. @param {BadgeData} b @param {number} x @param {number} y @param {number} w @param {number} h @param {typeof BADGE_COLORS.light} C */
function mini(b, x, y, w, h, C) {
	const mid = y + h / 2;
	const half = h / 2;
	const stale = b.state === 'stale';
	let out = '';
	for (let i = 3; i >= 0; i--) out += `<rect x="${x}" y="${(mid - SHARE[i + 1] * half).toFixed(1)}" width="${w}" height="${(2 * SHARE[i + 1] * half).toFixed(1)}" fill="${C.zone[ZONES[i]]}"/>`;
	out += `<line x1="${x}" x2="${x + w}" y1="${mid}" y2="${mid}" stroke="${C.text}" stroke-opacity=".45"/>`;
	const end = b.spark.at(-1)?.[0] ?? 0;
	const span = b.days * 86400;
	const X = (/** @type {number} */ t) => x + ((t - (end - span)) / span) * w;
	for (const e of b.events.filter((v) => v.end > end - span)) {
		const x0 = X(Math.max(e.start, end - span));
		const x1 = X(Math.min(e.end, end));
		out += `<rect x="${(x0 - 1.5).toFixed(1)}" y="${y}" width="${Math.max(3, x1 - x0 + 3).toFixed(1)}" height="${h}" fill="${C.event}"/>`;
	}
	const pts = b.spark.filter((p) => p[0] >= end - span).flatMap((p, i, a) => {
		const q = /** @type {const} */ ([X(p[0]), mid - z(p[1] / 100) * half]);
		return i && p[0] - a[i - 1][0] > 6 * 3600 ? [null, q] : [q];
	});
	out += `<path d="${path(pts)}" fill="none" stroke="${stale ? C.muted : C.measured}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"${stale ? ' stroke-dasharray="3 2"' : ''}${b.estimated ? ' opacity=".45"' : ''}/>`;
	if (b.estimated) out += `<line x1="${x}" x2="${x + w - 6}" y1="${y + 1}" y2="${y + 1}" stroke="${C.ref}" stroke-width="2" stroke-dasharray="4 3"/>`;
	const lp = /** @type {readonly [number, number] | null | undefined} */ (pts.at(-1));
	if (lp) out += `<circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="2.8" fill="${stale ? C.bg : C.measured}" stroke="${stale ? C.muted : C.bg}" stroke-width="1.5"/>`;
	return out;
}

const STATE_WORD = { par: 'par', drift: 'drift', strain: 'strain', break: 'break', event: 'event', stale: 'stale', basis: 'usual basis' };
const STATE_LABEL = { par: 'Par', drift: 'Drift', strain: 'Strain', break: 'Break', event: 'Event', stale: 'Stale', basis: 'Usual basis' };

/** @param {BadgeData} b @param {typeof BADGE_COLORS.light} C */
function colors(b, C) {
	const lv = b.state === 'event' ? 'break' : b.state === 'basis' ? 'par' : b.state;
	const fill = b.state === 'event' ? C.event : b.state === 'stale' ? C.bg : lv === 'par' ? C.par : C.zone[/** @type {'drift'} */ (lv)];
	const ink = b.state === 'event' ? C.onEvent : C.ink[/** @type {'par'} */ (lv)];
	return { lv: /** @type {'par' | 'drift' | 'strain' | 'break' | 'stale'} */ (lv), fill, ink };
}

/** @param {BadgeData} b @param {typeof BADGE_COLORS.light} C @param {number} rx @param {number} x @param {number} y */
function chip(b, C, rx, x, y) {
	const { lv, fill, ink } = colors(b, C);
	const label = STATE_LABEL[b.state];
	const w = 6 + 14 + 4 + tw(label, 11, true) + 8;
	return `<g transform="translate(${(rx - w).toFixed(1)} ${y})"><rect width="${w.toFixed(1)}" height="20" rx="4" fill="${fill}"${b.state === 'stale' ? ` stroke="${C.border}" stroke-dasharray="3 2"` : ''}/>${glyph(b.state === 'event' ? 'event' : lv, 6, 3, ink)}${text(label, { x: 24, y: 14, size: 11, fill: ink, weight: 700 })}</g>`;
}

/**
 * @param {'inline' | 'card' | 'chart'} kind @param {BadgeData} b @param {'light' | 'dark'} [theme]
 */
export function badgeSvg(kind, b, theme = 'light') {
	const C = BADGE_COLORS[theme];
	const { lv, fill, ink } = colors(b, C);
	const gtxt = b.gap === null ? '—' : gapText(b.gap);
	const head = `<title>${esc(b.title)}</title>`;
	const open = (/** @type {number} */ W, /** @type {number} */ H) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(b.title)}">${head}`;
	if (kind === 'inline') {
		const lw = 8 + 14 + 5 + tw(b.symbol, 11, true) + 8;
		const rt = `${gtxt} ${b.vs} · ${b.state === 'stale' ? `stale ${b.stale}` : STATE_WORD[b.state]}${b.estimated ? ' · est.' : ''}`;
		const rw = 8 + 14 + 4 + tw(rt, 11, true) + 9;
		const W = Math.ceil(lw + rw);
		const id = `r${b.symbol.replace(/\W/g, '')}${b.state}${theme}`;
		return `${open(W, 20)}<clipPath id="${id}"><rect width="${W}" height="20" rx="4"/></clipPath><g clip-path="url(#${id})"><rect width="${lw.toFixed(1)}" height="20" fill="${C.head}"/><rect x="${lw.toFixed(1)}" width="${(rw + 1).toFixed(1)}" height="20" fill="${fill}"/></g>${b.state === 'stale' ? `<rect x="${(lw + 0.5).toFixed(1)}" y=".5" width="${(rw - 1).toFixed(1)}" height="19" rx="3.5" fill="none" stroke="${C.border}" stroke-dasharray="3 2"/>` : ''}${glyph('par', 7, 3, C.onHead)}${text(b.symbol, { x: 27, y: 14, size: 11, fill: C.onHead, weight: 700 })}${glyph(b.state === 'event' ? 'event' : lv, lw + 7, 3, ink)}${text(rt, { x: lw + 8 + 14 + 4, y: 14, size: 11, fill: ink, weight: 700 })}</svg>`;
	}
	const gapFill = b.state === 'stale' ? C.muted : C.text;
	if (kind === 'card') {
		const W = 300;
		const H = 84;
		return `${open(W, H)}<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="8" fill="${C.bg}" stroke="${C.border}"/>${text(b.symbol, { x: 14, y: 25, size: 14, fill: C.text, weight: 800 })}${text(b.vs, { x: 14 + tw(b.symbol, 14, true) + 7, y: 25, size: 11, fill: C.muted })}${chip(b, C, W - 12, 0, 11)}${text(gtxt, { x: 14, y: 59, size: 24, fill: gapFill, weight: 800 })}${mini(b, 124, 39, 162, 26, C)}${text(b.note, { x: 14, y: 76, size: 9.5, fill: C.muted })}${text(`${b.days} days${b.estimated ? ' · history est.' : ''} · Parity`, { x: W - 14, y: 76, size: 9.5, fill: b.estimated ? C.ref : C.muted, anchor: 'end' })}</svg>`;
	}
	// chart: the zoned scale with every edge labelled, zone names in the right gutter, the pencil normal band (7-day median ± T),
	// events, and a legend line, so it reads on its own inside someone else's page
	const W = 560;
	const H = 244;
	const px = 54;
	const gutter = 46;
	const pw = W - px - gutter;
	const py = 52;
	const ph = 128;
	const mid = py + ph / 2;
	const half = ph / 2;
	const Yp = (/** @type {number} */ pct) => mid - z(pct) * half;
	let ticks = '';
	for (const e of [0.1, 0.5, 2]) for (const sg of [-1, 1]) ticks += text((sg < 0 ? MINUS : '+') + e.toFixed(2) + '%', { x: px - 6, y: Number((Yp(sg * e) + 3.5).toFixed(1)), size: 9.5, fill: C.muted, anchor: 'end' });
	ticks += text('0', { x: px - 6, y: mid + 3.5, size: 9.5, fill: C.text, weight: 700, anchor: 'end' });
	let names = text('Par', { x: px + pw + 6, y: mid + 3.5, size: 9, fill: C.ink.par, weight: 700 });
	ZONES.slice(1).forEach((zn, i) => {
		for (const sg of [-1, 1]) names += text(zn[0].toUpperCase() + zn.slice(1), { x: px + pw + 6, y: Number((mid - sg * ((SHARE[i + 1] + SHARE[i + 2]) / 2) * half + 3.2).toFixed(1)), size: 9, fill: C.ink[/** @type {'drift'} */ (zn)], weight: 700 });
	});
	// The normal band, where the spark carries the 7-day normal
	let band = '';
	if (b.T) {
		const end = b.spark.at(-1)?.[0] ?? 0;
		const span = b.days * 86400;
		const X = (/** @type {number} */ t) => px + ((t - (end - span)) / span) * pw;
		/** @type {[number, number, number][][]} */
		const runs = [[]];
		for (const p of b.spark.filter((q) => q[0] >= end - span)) {
			const base = p[2];
			if (base === null || base === undefined) {
				if (runs.at(-1)?.length) runs.push([]);
				continue;
			}
			/** @type {[number, number, number][]} */ (runs.at(-1)).push([X(p[0]), Yp((base + b.T) / 100), Yp((base - b.T) / 100)]);
		}
		for (const r of runs.filter((x) => x.length > 1)) {
			const top = r.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L');
			const bot = [...r].reverse().map((q) => `${q[0].toFixed(1)} ${q[2].toFixed(1)}`).join('L');
			band += `<path d="M${top}L${bot}Z" fill="${C.ref}" fill-opacity=".16" stroke="${C.ref}" stroke-opacity=".6" stroke-width=".8"/>`;
		}
	}
	const head1 = b.symbol;
	const x2 = 16 + tw(head1, 17, true) + 8;
	const x3 = x2 + tw(gtxt, 17, true) + 10;
	const legend = `Zones: Par under 0.10% · Drift to 0.50% · Strain to 2.00% · Break beyond${b.T ? ` · band: its normal (7-day median ± ${(b.T / 100).toFixed(2)}%)` : ''}${b.estimated ? ' · history est.' : ''}`;
	const plot = mini(b, px, py, pw, ph, C);
	// the band sits over the zones and under the line: split the mini chart after its zone rectangles
	const cut = plot.indexOf('<line');
	return `${open(W, H)}<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="${C.bg}" stroke="${C.border}"/>${text(head1, { x: 16, y: 32, size: 17, fill: C.text, weight: 800 })}${text(gtxt, { x: x2, y: 32, size: 17, fill: gapFill, weight: 800 })}${text(`${b.vs}, last ${b.days} days`, { x: x3, y: 32, size: 11.5, fill: C.muted })}${chip(b, C, W - 16, 0, 17)}${ticks}${plot.slice(0, cut)}${band}${plot.slice(cut)}${names}${text(legend, { x: 16, y: py + ph + 22, size: 9.5, fill: b.estimated ? C.ref : C.muted })}${text(b.note, { x: 16, y: H - 14, size: 10, fill: C.muted })}${text('Parity · data: CoinGecko, Solana', { x: W - 16, y: H - 14, size: 10, fill: C.muted, anchor: 'end' })}</svg>`;
}
