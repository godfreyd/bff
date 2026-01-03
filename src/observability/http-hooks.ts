import { FastifyInstance } from 'fastify';
import {
	httpRequestsTotal,
	httpLatency,
} from './metrics/http';

declare module 'fastify' {
	interface FastifyRequest {
		__startTime?: bigint;
	}
}

export function setupHttpMetrics(app: FastifyInstance) {
	app.addHook('onRequest', (req, _reply, done) => {
		req.__startTime = process.hrtime.bigint();
		done();
	});

	app.addHook('onResponse', (req, reply, done) => {
		if (req.routeOptions?.url === '/metrics') {
			return done();
		}

		if (!req.__startTime) return done();

		const durationMs =
			Number(process.hrtime.bigint() - req.__startTime) / 1e6;

		const route =
			req.routeOptions?.url ?? 'unknown';

		httpRequestsTotal.inc({
			method: req.method,
			route,
			status: reply.statusCode,
		});

		httpLatency.observe(
			{
				method: req.method,
				route,
				status: reply.statusCode,
			},
			durationMs
		);

		done();
	});
}
