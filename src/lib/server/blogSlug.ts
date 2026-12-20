const BLOG_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_BLOG_SLUG_LEN = 120;

export function isValidBlogSlug(slug: string | undefined | null): slug is string {
	if (!slug) return false;
	return slug.length >= 2 && slug.length <= MAX_BLOG_SLUG_LEN && BLOG_SLUG_RE.test(slug);
}
