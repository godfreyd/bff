
import { DESKTOP_ENDPOINTS } from '../../../constants/endpoints';
import { httpClient } from '../../../utils/httpClient';
import { Album } from './types';

export async function fetchAlbums(userId: number): Promise<Album[]> {
	return await httpClient.get<Album[]>(
		DESKTOP_ENDPOINTS.ALBUMS(userId),
		{ endpoint: '/albums' }
	);
}
