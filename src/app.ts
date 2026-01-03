import Fastify from 'fastify';
import cors from '@fastify/cors'
import v1 from './routes/v1';
import { isProd } from './utils/isProd';
import { setupHttpMetrics } from './observability/http-hooks';
import { metricsRoute } from './observability/metrics-route';
import { env } from './config/env';
import rateLimit from '@fastify/rate-limit';
import { MOBILE_ENDPOINTS } from './constants/endpoints';

export const app = Fastify({
	logger: {
		level: isProd ? 'info' : 'debug',
		redact: ['req.headers.authorization'],
	},
});

setupHttpMetrics(app);
metricsRoute(app);

app.register(rateLimit, {
	max: (request) =>
		request.raw.url?.startsWith(MOBILE_ENDPOINTS.METRICS) ? env.METRICS_RATE_LIMIT : env.RATE_LIMIT,
	keyGenerator: (request) => request.ip,
});

app.register(cors, {
	origin: isProd && env.ALLOWED_ORIGINS
		? env.ALLOWED_ORIGINS.split(',').filter(Boolean)
		: true,
	methods: ['GET', 'POST']
});

app.register(v1, { prefix: '/mobile/v1' });

export default app;