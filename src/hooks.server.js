import { paraglideMiddleware } from '#lib/paraglide/server.js';

// Paraglide picks the language for each request and writes it into <html lang>.
// In Kit 3 event.request is read-only, so a copy of the event carries the new request.
/** @type {import('@sveltejs/kit/hooks').Handle} */
export const handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) =>
		resolve({ ...event, request }, { transformPageChunk: ({ html }) => html.replace('%lang%', locale) })
	);
