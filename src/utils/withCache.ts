import { redis } from "./redisClient";
import { InMemoryCache } from "./memoryCache";
import { cacheHits, cacheMisses, cacheLatency, cacheErrors } from "../observability/metrics/cache";

const memoryCache = new InMemoryCache();

const pending = new Map<string, Promise<any>>();

enum CACHE_TYPE {
	REDIS = 'redis',
	MEMORY = 'memory'
}

enum OPERATION_TYPE {
	SET = 'set',
	GET = 'get'
}

async function getFromCache<T>(key: string): Promise<T | null> {
	if (redis) {
		try {
			const start = Date.now();
			const raw = await redis.get(key);
			cacheLatency.observe(
				{ cache_type: CACHE_TYPE.REDIS, operation: OPERATION_TYPE.GET },
				Date.now() - start
			);

			if (raw) {
				cacheHits.inc({ cache_type: CACHE_TYPE.REDIS });
				return JSON.parse(raw);
			}

			cacheMisses.inc({ cache_type: CACHE_TYPE.REDIS });
			return null;
		} catch {
			cacheErrors.inc({ cache_type: CACHE_TYPE.REDIS, operation: OPERATION_TYPE.GET });
			return null;
		}
	}

	const start = Date.now();
	try {
		const cached = await memoryCache.get<T>(key);

		cacheLatency.observe(
			{ cache_type: CACHE_TYPE.MEMORY, operation: OPERATION_TYPE.GET },
			Date.now() - start
		);

		if (cached !== null) {
			cacheHits.inc({ cache_type: CACHE_TYPE.MEMORY });
			return cached;
		}

		cacheMisses.inc({ cache_type: CACHE_TYPE.MEMORY });
		return null;
	} catch (error) {
		cacheErrors.inc({ cache_type: CACHE_TYPE.MEMORY, operation: OPERATION_TYPE.GET });
		return null;
	}
}

async function setToCache<T>(
	key: string,
	ttl: number,
	value: T
): Promise<void> {
	if (redis) {
		try {
			const start = Date.now();
			await redis.setex(key, ttl, JSON.stringify(value));
			cacheLatency.observe(
				{ cache_type: CACHE_TYPE.REDIS, operation: OPERATION_TYPE.SET },
				Date.now() - start
			);
		} catch (error) {
			cacheErrors.inc({ cache_type: CACHE_TYPE.REDIS, operation: OPERATION_TYPE.SET });
		}
	} else {
		try {
			const start = Date.now();
			await memoryCache.setex(key, ttl, value);
			cacheLatency.observe(
				{ cache_type: CACHE_TYPE.MEMORY, operation: OPERATION_TYPE.SET },
				Date.now() - start
			);
		} catch (error) {
			cacheErrors.inc({ cache_type: CACHE_TYPE.MEMORY, operation: OPERATION_TYPE.SET });
		}
	}
}

export async function withCache<T>(
	key: string,
	ttl: number = 60,
	fn: () => Promise<T>
): Promise<T> {
	if (pending.has(key)) {
		return pending.get(key)!;
	}

	const cached = await getFromCache<T>(key);
	if (cached !== null) {
		return cached;
	}

	const promise = fn()
		.then(async (data) => {
			setToCache(key, ttl, data);
			return data;
		})
		.finally(() => {
			pending.delete(key);
		});

	pending.set(key, promise);
	return promise;
}