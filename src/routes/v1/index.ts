import { FastifyInstance } from 'fastify';
import userSummaryRoute from './summary/route';

export default async function mobileRoutes(app: FastifyInstance) {
	app.register(userSummaryRoute);
}