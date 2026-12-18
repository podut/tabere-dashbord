import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isRateLimited, getRateLimitBucketCount, resetRateLimitBuckets } from './rateLimit';

describe('isRateLimited', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-18T12:00:00Z'));
		resetRateLimitBuckets();
	});
	afterEach(() => vi.useRealTimers());

	it('allows up to the limit then blocks', () => {
		const key = 'k-limit';
		for (let i = 0; i < 3; i++) expect(isRateLimited(key, 3, 1000)).toBe(false);
		expect(isRateLimited(key, 3, 1000)).toBe(true);
	});

	it('resets after the window', () => {
		const key = 'k-reset';
		for (let i = 0; i < 3; i++) isRateLimited(key, 2, 1000);
		expect(isRateLimited(key, 2, 1000)).toBe(true);
		vi.advanceTimersByTime(1001);
		expect(isRateLimited(key, 2, 1000)).toBe(false);
	});

	it('tracks keys independently', () => {
		isRateLimited('a', 1, 1000);
		expect(isRateLimited('a', 1, 1000)).toBe(true);
		expect(isRateLimited('b', 1, 1000)).toBe(false);
	});

	it('prunes expired buckets periodically to prevent unbounded growth', () => {
		for (let i = 0; i < 50; i++) isRateLimited(`old-${i}`, 5, 1000);
		expect(getRateLimitBucketCount()).toBe(50);

		vi.advanceTimersByTime(61_000);
		isRateLimited('fresh', 5, 1000);
		expect(getRateLimitBucketCount()).toBe(1);
	});
});
