// A rate-limited queue and an in-memory TTL cache, shared by every request of the server process.
// The Analyst plan allows 500 requests/minute; the default pace here is 5 per second (300/min), 4 in flight.

/**
 * Starts tasks at most `concurrency` at a time and at least `minGapMs` apart.
 * @param {{ minGapMs?: number, concurrency?: number }} [opts]
 */
export function createLimiter({ minGapMs = 200, concurrency = 4 } = {}) {
	/** @type {{ fn: () => Promise<any>, resolve: (v: any) => void, reject: (e: any) => void }[]} */
	const queue = [];
	let active = 0;
	let lastStart = 0;
	/** @type {ReturnType<typeof setTimeout> | null} */
	let timer = null;
	const pump = () => {
		if (timer) return;
		while (queue.length && active < concurrency) {
			const wait = lastStart + minGapMs - Date.now();
			if (wait > 0) {
				timer = setTimeout(() => {
					timer = null;
					pump();
				}, wait);
				return;
			}
			const task = /** @type {NonNullable<typeof queue[number]>} */ (queue.shift());
			active++;
			lastStart = Date.now();
			task
				.fn()
				.then(task.resolve, task.reject)
				.finally(() => {
					active--;
					pump();
				});
		}
	};
	return {
		/** @template T @param {() => Promise<T>} fn @returns {Promise<T>} */
		run: (fn) =>
			new Promise((resolve, reject) => {
				queue.push({ fn, resolve, reject });
				pump();
			}),
		get pending() {
			return queue.length + active;
		}
	};
}

/**
 * Promise cache with a TTL per entry. Concurrent calls for one key share one load; failures are not cached.
 * The oldest entries go first when `max` is exceeded.
 * @param {{ max?: number, now?: () => number }} [opts]
 */
export function createCache({ max = 3000, now = Date.now } = {}) {
	/** @type {Map<string, { expires: number, value: Promise<any> }>} */
	const map = new Map();
	return {
		/** @template T @param {string} key @param {number} ttlMs @param {() => Promise<T>} load @returns {Promise<T>} */
		get(key, ttlMs, load) {
			const hit = map.get(key);
			if (hit && hit.expires > now()) return hit.value;
			const value = load();
			// Delete first, so a reloaded key moves to the end and the eviction below takes the oldest entry, not a hot one
			map.delete(key);
			map.set(key, { expires: now() + ttlMs, value });
			value.catch(() => {
				if (map.get(key)?.value === value) map.delete(key);
			});
			if (map.size > max) {
				const t = now();
				for (const [k, v] of map) if (v.expires <= t) map.delete(k);
				while (map.size > max) map.delete(/** @type {string} */ (map.keys().next().value));
			}
			return value;
		},
		get size() {
			return map.size;
		},
		clear: () => map.clear()
	};
}
