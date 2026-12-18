// Rate-limit simplu, in-memory, per IP, cu curatare periodica a intrarilor
// expirate si plafon maxim (previne cresterea necontrolata a memoriei la scanari).
// In productie, configureaza ADDRESS_HEADER / XFF_DEPTH pe adapter-node ca
// getClientAddress() sa vada IP-ul real din spatele proxy-ului.
const MAX_BUCKETS = 10_000;
const PRUNE_INTERVAL_MS = 60_000;
const buckets = new Map<string, { count: number; resetAt: number }>();
let lastPruneAt = 0;

function pruneExpired(now: number): void {
	if (now - lastPruneAt < PRUNE_INTERVAL_MS && buckets.size < MAX_BUCKETS) return;
	lastPruneAt = now;
	for (const [k, b] of buckets) {
		if (now > b.resetAt) buckets.delete(k);
	}
	// Daca dupa curatare inca suntem la plafon (flood cu IP-uri unice active),
	// eliminam cele mai vechi intrari (ordinea de insertie a Map-ului).
	while (buckets.size >= MAX_BUCKETS) {
		const oldestKey = buckets.keys().next().value;
		if (oldestKey === undefined) break;
		buckets.delete(oldestKey);
	}
}

export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
	const now = Date.now();
	pruneExpired(now);

	const bucket = buckets.get(key);
	if (!bucket || now > bucket.resetAt) {
		buckets.set(key, { count: 1, resetAt: now + windowMs });
		return false;
	}

	bucket.count += 1;
	return bucket.count > limit;
}

export function getRateLimitBucketCount(): number {
	return buckets.size;
}

export function resetRateLimitBuckets(): void {
	buckets.clear();
	lastPruneAt = 0;
}
