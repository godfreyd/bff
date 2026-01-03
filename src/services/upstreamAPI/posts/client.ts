
import { DESKTOP_ENDPOINTS } from '../../../constants/endpoints';
import { httpClient } from '../../../utils/httpClient';
import { Post } from './types';

export async function fetchPosts(userId: number): Promise<Post[]> {
	return await httpClient.get<Post[]>(
		DESKTOP_ENDPOINTS.POSTS(userId),
		{ endpoint: '/posts' }
	);
}
