// GET /api/events: every event of the last 90 days, newest first.
import { service } from '#lib/server/app.js';
import { failed, ok } from '#lib/server/respond.js';

export const config = { maxDuration: 60 };

export async function GET() {
	try {
		return ok(await service.events());
	} catch (e) {
		return failed(e);
	}
}
