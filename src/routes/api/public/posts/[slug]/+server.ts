import { error, json } from '@sveltejs/kit';
import { PostRepository } from '$lib/data/repositories/PostRepository';
import { isValidBlogSlug } from '$lib/server/blogSlug';
import { isRateLimited } from '$lib/server/rateLimit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, getClientAddress }) => {
	if (!isValidBlogSlug(params.slug)) {
		throw error(404, 'Articol negasit');
	}

	if (isRateLimited(`post:${getClientAddress()}`, 240, 60_000)) {
		return json(
			{ error: 'Prea multe cereri' },
			{ status: 429, headers: { 'Retry-After': '60' } }
		);
	}

	const post = await PostRepository.getPostBySlug(params.slug);
	if (!post || !post.is_published || (post.published_at && new Date(post.published_at) > new Date())) {
		throw error(404, 'Articol negasit');
	}

	return json(post, {
		headers: {
			'Cache-Control': 'public, max-age=30, stale-while-revalidate=60'
		}
	});
};
