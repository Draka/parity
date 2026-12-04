// GET /api/assets: the live table (12 assets: gap, deviation, state, scores, anchors, pools).
import { service } from '#lib/server/app.js';
import { failed, ok } from '#lib/server/respond.js';

export const config = { maxDuration: 60 };

export async function GET() {
	try {
		return ok(await service.assets());
	} catch (e) {
		return failed(e);
	}
}
