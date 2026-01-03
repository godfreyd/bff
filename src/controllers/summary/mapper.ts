import { FastifyBaseLogger } from "fastify";
import { project } from "../../lib/json-builder";
import { ProjectionContext } from "../../lib/json-builder/types";
import { Album } from "../../services/upstreamAPI/albums/types";
import { Post } from "../../services/upstreamAPI/posts/types";

export function mapper(
	userId: number,
	albums: Album[],
	posts: Post[],
	logger: FastifyBaseLogger
) {
	const ctx: ProjectionContext = {
		mode: 'soft',
		logger: (msg: string, meta?: any) => {
			logger.warn({ msg, ...meta }, 'Projection warning');
		},
	};

	const schema = {
		userId: {
			$transform: () => String(userId)
		},
		albumsCount: {
			$path: 'albums',
			$transform: (arr: Album[]) => arr.length,
		},
		postsCount: {
			$path: 'posts',
			$transform: (arr: Post[]) => arr.length,
		},
		albums: {
			$path: 'albums',
			$slice: 10,
			$map: {
				id: 'id',
				title: 'title',
			},
		},
		posts: {
			$path: 'posts',
			$slice: 2,
			$transform: (arr: Post[]) => arr.map(({ title }) => title),
		},
	};

	const source = { albums, posts };

	return project(source, schema, ctx);
}