import { createBreaker } from '../../../utils/circuitBreaker';
import { withCache } from '../../../utils/withCache';
import { fetchAlbums } from './client';

async function getAlbumsInternal(userId: number) {
	return withCache(
		`albums:${userId}`,
		120,
		() => fetchAlbums(userId)
	);
}

export const getAlbums = createBreaker(getAlbumsInternal, {
	name: 'albums.fetch',
	timeout: 3000,
});
