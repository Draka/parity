// The event feed as JSON Feed 1.1 and Atom. Item ids are stable (`parity:<symbol>-<start>`): an event keeps its id between builds.
import { ATTRIBUTION, eventTitle } from './api.js';
import { formatBpUnit } from './format.js';

const iso = (/** @type {number} */ t) => new Date(t * 1000).toISOString();

/** @param {any} e */
function summary(e) {
	const lines = [
		eventTitle(e) + '.',
		`Peak ${formatBpUnit(e.peak_bp)} from its own 7-day baseline (${e.severity}), ${e.hours} qualifying hour${e.hours === 1 ? '' : 's'} between ${iso(e.start)} and ${iso(e.end)}, $${e.usd_volume.toLocaleString('en-US')} traded in the reference pools, ${e.confidence === 'multi_pool' ? 'two or more pools agreeing' : 'a single pool (low confidence)'}.`
	];
	for (const a of e.annotations ?? []) if (a.code === 'lst_episode') lines.push(`Part of a market-wide LST episode: ${a.assets.join(', ')}.`);
	return lines.join(' ');
}

/** @param {{ events: any[], generated_at: number }} payload @param {string} origin e.g. https://parity.example */
export function feedJson(payload, origin) {
	return {
		version: 'https://jsonfeed.org/version/1.1',
		title: 'Parity: peg events on Solana',
		home_page_url: origin + '/',
		feed_url: origin + '/feed.json',
		description: `Depeg events for 12 Solana assets. ${ATTRIBUTION}`,
		language: 'en',
		items: payload.events.map((e) => ({
			id: `parity:${e.id}`,
			url: `${origin}/asset/${e.symbol}`,
			title: eventTitle(e),
			content_text: summary(e),
			date_published: iso(e.start),
			date_modified: iso(e.end),
			tags: [e.symbol, e.severity, e.direction, ...(e.episode ? ['lst-episode'] : [])],
			_parity: { peak_bp: e.peak_bp, hours: e.hours, severity: e.severity, confidence: e.confidence, usd_volume: e.usd_volume }
		}))
	};
}

const esc = (/** @type {string} */ s) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] ?? c);

/** @param {{ events: any[], generated_at: number }} payload @param {string} origin */
export function feedAtom(payload, origin) {
	const items = payload.events
		.map(
			(e) => `  <entry>
    <id>parity:${esc(e.id)}</id>
    <title>${esc(eventTitle(e))}</title>
    <link href="${esc(`${origin}/asset/${e.symbol}`)}"/>
    <published>${iso(e.start)}</published>
    <updated>${iso(e.end)}</updated>
    <category term="${esc(e.symbol)}"/>
    <summary>${esc(summary(e))}</summary>
  </entry>`
		)
		.join('\n');
	return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${esc(origin)}/feed.xml</id>
  <title>Parity: peg events on Solana</title>
  <subtitle>${esc(ATTRIBUTION)}</subtitle>
  <link rel="self" href="${esc(origin)}/feed.xml"/>
  <link href="${esc(origin)}/"/>
  <updated>${iso(payload.generated_at)}</updated>
${items}
</feed>
`;
}
