import { FastifyInstance } from 'fastify';
import { summarySchema } from './schema';
import { createUserSummaryController } from '../../../controllers/summary/controller';
import { MOBILE_ENDPOINTS } from '../../../constants/endpoints';

const controller = createUserSummaryController();

export default async function userSummaryRoute(app: FastifyInstance) {
	app.get(
		MOBILE_ENDPOINTS.SUMMARY,
		{
			schema: summarySchema,
		},
		controller.get
	);
}
