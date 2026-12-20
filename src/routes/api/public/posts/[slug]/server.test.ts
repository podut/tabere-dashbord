import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetRateLimitBuckets } from '$lib/server/rateLimit';

const getPostBySlugMock = vi.fn();

vi.mock('$lib/data/repositories/PostRepository', () => ({
	PostRepository: {
		getPostBySlug: (...args: unknown[]) => getPostBySlugMock(...args)
	}
}));

import { GET } from './+server';

function makeEvent(slug: string, ip = '203.0.113.10') {
	return {
		params: { slug },
		getClientAddress: () => ip
	} as unknown as Parameters<typeof GET>[0];
}

describe('GET /api/public/posts/[slug]', () => {
	beforeEach(() => {
		getPostBySlugMock.mockReset();
		resetRateLimitBuckets();
	});

	it.each([
		'../etc',
		'Tabara-Iarna',
		'slug_cu_underscore',
		'slug--dublu',
		'-incepe-cu-cratima',
		'a',
		'a'.repeat(121)
	])('respinge slug-ul invalid "%s" cu 404 fara sa interogheze DB', async (badSlug) => {
		await expect(GET(makeEvent(badSlug))).rejects.toMatchObject({ status: 404 });
		expect(getPostBySlugMock).not.toHaveBeenCalled();
	});

	it('respinge cu 404 un articol nepublicat sau programat in viitor', async () => {
		getPostBySlugMock.mockResolvedValueOnce({
			slug: 'articol-viitor',
			is_published: true,
			published_at: new Date(Date.now() + 86_400_000).toISOString()
		});
		await expect(GET(makeEvent('articol-viitor'))).rejects.toMatchObject({ status: 404 });

		getPostBySlugMock.mockResolvedValueOnce({
			slug: 'articol-draft',
			is_published: false,
			published_at: null
		});
		await expect(GET(makeEvent('articol-draft'))).rejects.toMatchObject({ status: 404 });
	});

	it('returneaza 200 si Cache-Control pentru un articol publicat valid', async () => {
		getPostBySlugMock.mockResolvedValueOnce({
			slug: 'ghid-supravietuire-2026',
			title: 'Ghid',
			is_published: true,
			published_at: new Date(Date.now() - 60_000).toISOString()
		});

		const res = await GET(makeEvent('ghid-supravietuire-2026'));
		expect(res.status).toBe(200);
		expect(res.headers.get('cache-control')).toContain('max-age=30');
		const data = await res.json();
		expect(data.slug).toBe('ghid-supravietuire-2026');
	});

	it('aplica rate limit 429 dupa depasirea pragului per IP', async () => {
		getPostBySlugMock.mockResolvedValue({
			slug: 'articol-ok',
			is_published: true,
			published_at: new Date(Date.now() - 60_000).toISOString()
		});

		for (let i = 0; i < 240; i++) {
			const r = await GET(makeEvent('articol-ok', '198.51.100.7'));
			expect(r.status).toBe(200);
		}
		const limited = await GET(makeEvent('articol-ok', '198.51.100.7'));
		expect(limited.status).toBe(429);
		expect(limited.headers.get('retry-after')).toBe('60');
	});
});
