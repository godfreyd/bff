import { FastifyReply, FastifyRequest } from 'fastify';
import { mapper } from './mapper';
import { getAlbums } from '../../services/upstreamAPI/albums/service';
import { getPosts } from '../../services/upstreamAPI/posts/service';

type UserSummaryParams = {
	userId: string;
};

export function createUserSummaryController() {
	async function get(
		request: FastifyRequest<{ Params: UserSummaryParams }>,
		reply: FastifyReply
	) {
		const userId = parseInt(request.params.userId, 10);

		const [albums, posts] = await Promise.all([
			getAlbums(userId),
			getPosts(userId),
		]);

		const result = mapper(userId, albums, posts, request.log);

		return reply.send({ result });
	}

	return {
		get,
	};
}
