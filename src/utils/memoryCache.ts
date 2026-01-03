interface CacheItem<T> {
	value: T;
	expiresAt: number;
}

export class InMemoryCache {
	private store = new Map<string, CacheItem<any>>();

	async get<T>(key: string): Promise<T | null> {
		const item = this.store.get(key);
		if (!item) return null;

		if (Date.now() > item.expiresAt) {
			this.store.delete(key);
			return null;
		}
		return item.value;
	}

	async setex<T>(key: string, ttl: number, value: T): Promise<void> {
		this.store.set(key, { value, expiresAt: Date.now() + ttl * 1000 });
	}
}