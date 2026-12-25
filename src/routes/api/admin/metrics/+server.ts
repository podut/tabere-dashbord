import { json } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

// Metrici website: proxy spre endpointul MCP existent
// (htcmx-mcp-admin, /mcp/website-metrics), care refoloseste rapoartele
// GA4/Search Console deja implementate acolo. Doar admini.
export const GET: RequestHandler = async ({ request }) => {
	const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
	if (!token) return json({ error: 'Neautentificat' }, { status: 401 });

	const caller = createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
		global: { headers: { Authorization: `Bearer ${token}` } },
		auth: { persistSession: false, autoRefreshToken: false }
	});
	const { data: isAdmin, error: adminErr } = await caller.rpc('is_admin');
	if (adminErr || isAdmin !== true) return json({ error: 'Doar adminii pot vedea metricile' }, { status: 403 });

	const url = env.MCP_METRICS_URL || 'https://taberehtcmx.ro/mcp/website-metrics';
	try {
		const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
		const body = await res.json().catch(() => null);
		if (!res.ok) {
			return json({ error: body?.error ?? `MCP metrici a raspuns ${res.status}` }, { status: 502 });
		}
		return json(body);
	} catch (err) {
		console.error('metrics proxy failed', err);
		return json({ error: 'Nu pot contacta MCP-ul pentru metrici' }, { status: 502 });
	}
};
