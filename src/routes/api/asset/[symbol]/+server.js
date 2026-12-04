// GET /api/asset/{symbol}: 90 day hourly series, events and notes for one asset.
import { json } from '@sveltejs/kit';
import { service } from '#lib/server/app.js';
import { failed, ok } from '#lib/server/respond.js';

export const config = { maxDuration: 60 };

export async function GET({ params }) {
	try {
		const body = await service.asset(params.symbol);
		return body ? ok(body) : json({ error: 'unknown_asset' }, { status: 404 });
	} catch (e) {
		return failed(e);
	}
}
