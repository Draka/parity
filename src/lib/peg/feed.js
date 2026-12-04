// The event feed as JSON Feed 1.1 and Atom. Item ids are stable (`parity:<symbol>-<start>`): an event keeps its id between builds.
// Titles and summaries use the site's words (Minor event, Depeg, Major depeg) and name each quantity: the gap to the reference at the
// peak hour, and the distance past the 7-day normal that the rule tests. A feed served from the saved snapshot says so, with its age.
import { ATTRIBUTION, SEVERITY_WORD, eventBp, eventTitle, refWords } from './api.js';

const iso = (/** @type {number} */ t) => new Date(t * 1000).toISOString();
const hhmm = (/** @type {number} */ t) => iso(t).slice(0, 16).replace('T', ' ') + ' UTC';

/** @param {any} e */
function summary(e) {
	const bp = eventBp(e);
	const lines = [
		eventTitle(e) + '.',
		`Peak hour ${hhmm(e.peak_t)}: gap to ${refWords(e.symbol, !!e.estimated)} ${bp.gap}; its 7-day normal was ${bp.normal}, so the hour was ${bp.past} past it (threshold ${e.threshold_bp} bp).`,
		`${SEVERITY_WORD[/** @type {'minor'} */ (e.severity)] ?? 'Event'}: ${e.hours} qualifying hour${e.hours === 1 ? '' : 's'} between ${hhmm(e.start)} and ${hhmm(e.end)}, $${e.usd_volume.toLocaleString('en-US')} traded in the reference pools, ${e.confidence === 'multi_pool' ? `up to ${e.agreeing_pools ?? e.pools.length} pool${(e.agreeing_pools ?? e.pools.length) === 1 ? '' : 's'} agreeing in an hour` : 'a single pool (low confidence)'}.`
	];
	for (const a of e.annotations ?? []) if (a.code === 'lst_episode') lines.push(`Part of a market-wide LST episode: ${a.assets.join(', ')}.`);
	return lines.join(' ');
}

/** "Stale: saved snapshot from 2026-12-04 04:31 UTC, 3 h old." or "". @param {{ stale?: boolean, snapshot_at?: number | null, age_hours?: number | null }} p */
function staleNote(p) {
	if (!p.stale) return '';
	return `Stale: served from the saved snapshot of ${p.snapshot_at ? hhmm(p.snapshot_at) : 'an unknown time'}${typeof p.age_hours === 'number' ? `, ${Math.round(p.age_hours)} h old` : ''}.`;
}

/** @param {any} e @param {string} origin */
const link = (e, origin) => `${origin}/asset/${e.symbol.toLowerCase()}#${e.id}`;

/** @param {{ events: any[], generated_at: number, stale?: boolean, snapshot_at?: number | null, age_hours?: number | null }} payload @param {string} origin e.g. https://parity.example */
export function feedJson(payload, origin) {
	const stale = staleNote(payload);
	return {
		version: 'https://jsonfeed.org/version/1.1',
		title: stale ? 'Parity: peg events on Solana (stale)' : 'Parity: peg events on Solana',
		home_page_url: origin + '/',
		feed_url: origin + '/feed.json',
		description: `Depeg events for 12 Solana assets. ${ATTRIBUTION}${stale ? ` ${stale}` : ''}`,
		language: 'en',
		_parity: { stale: !!payload.stale, snapshot_at: payload.snapshot_at ?? null, age_hours: payload.age_hours ?? null },
		items: payload.events.map((e) => ({
			id: `parity:${e.id}`,
			url: link(e, origin),
			title: eventTitle(e),
			content_text: stale ? `${summary(e)} ${stale}` : summary(e),
			date_published: iso(e.start),
			date_modified: iso(e.end),
			tags: [e.symbol, e.severity, e.direction, ...(e.episode ? ['lst-episode'] : []), ...(payload.stale ? ['stale'] : [])],
			_parity: { peak_bp: e.peak_bp, gap_at_peak_bp: e.gap_at_peak_bp, baseline_bp: e.baseline_bp, hours: e.hours, severity: e.severity, confidence: e.confidence, usd_volume: e.usd_volume, stale: !!payload.stale }
		}))
	};
}

const esc = (/** @type {string} */ s) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] ?? c);

/** @param {{ events: any[], generated_at: number, stale?: boolean, snapshot_at?: number | null, age_hours?: number | null }} payload @param {string} origin */
export function feedAtom(payload, origin) {
	const stale = staleNote(payload);
	const items = payload.events
		.map(
			(e) => `  <entry>
    <id>parity:${esc(e.id)}</id>
    <title>${esc(eventTitle(e))}</title>
    <link href="${esc(link(e, origin))}"/>
    <published>${iso(e.start)}</published>
    <updated>${iso(e.end)}</updated>
    <category term="${esc(e.symbol)}"/>
    <summary>${esc(stale ? `${summary(e)} ${stale}` : summary(e))}</summary>
  </entry>`
		)
		.join('\n');
	return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${esc(origin)}/feed.xml</id>
  <title>${stale ? 'Parity: peg events on Solana (stale)' : 'Parity: peg events on Solana'}</title>
  <subtitle>${esc(stale ? `${ATTRIBUTION} ${stale}` : ATTRIBUTION)}</subtitle>
  <link rel="self" href="${esc(origin)}/feed.xml"/>
  <link href="${esc(origin)}/"/>
  <updated>${iso(payload.generated_at)}</updated>
${items}
</feed>
`;
}
