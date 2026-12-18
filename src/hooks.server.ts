import { dev } from '$app/environment';
import type { Handle } from '@sveltejs/kit';
const SECURITY_HEADERS: Record<string, string> = {
	'Strict-Transport-Security': 'max-age=31536000',
	'X-Frame-Options': 'DENY',
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
	'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
	'X-Robots-Tag': 'noindex, nofollow'
};

function applySecurityHeaders(response: Response): Response {
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		response.headers.set(name, value);
	}
	return response;
}

const ALLOWED_ORIGINS = new Set([
	'https://taberehtcmx.ro',
	'https://www.taberehtcmx.ro'
]);

function isAllowedOrigin(origin: string | null): boolean {
	if (!origin) return false;
	if (ALLOWED_ORIGINS.has(origin)) return true;
	// Doar in dev local: origin pe localhost / IP LAN, orice port.
	return dev && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+$/.test(origin);
}

export const handle: Handle = async ({ event, resolve }) => {
	if (!event.url.pathname.startsWith('/api/public/')) {
		return applySecurityHeaders(await resolve(event));
	}

	const origin = event.request.headers.get('origin');
	const allowOrigin = isAllowedOrigin(origin) ? (origin as string) : '';

	if (event.request.method === 'OPTIONS') {
		return new Response(null, {
			status: 204,
			headers: {
				...SECURITY_HEADERS,
				'Access-Control-Allow-Origin': allowOrigin,
				'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
				'Access-Control-Allow-Headers': 'Content-Type',
				'Access-Control-Max-Age': '86400',
				Vary: 'Origin'
			}
		});
	}

	const response = await resolve(event);
	if (allowOrigin) {
		response.headers.set('Access-Control-Allow-Origin', allowOrigin);
		response.headers.append('Vary', 'Origin');
	}
	return applySecurityHeaders(response);
};
