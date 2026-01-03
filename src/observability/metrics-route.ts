import { FastifyInstance } from 'fastify';
import { register } from './metrics';

export async function metricsRoute(app: FastifyInstance) {
  app.get('/metrics', async (_, reply) => {
    reply
      .header('Content-Type', register.contentType)
      .send(await register.metrics());
  });
}
