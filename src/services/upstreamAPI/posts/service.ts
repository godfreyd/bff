import { createBreaker } from '../../../utils/circuitBreaker';
import { withCache } from '../../../utils/withCache';
import { fetchPosts } from './client';

async function getPostsInternal(userId: number) {
	return withCache(
		`posts:${userId}`,
		120,
		() => fetchPosts(userId)
	);
}

export const getPosts = createBreaker(getPostsInternal, {
	name: 'posts.fetch',
	timeout: 3000,
});