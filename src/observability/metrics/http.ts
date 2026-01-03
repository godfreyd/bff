import { client, register } from './index';

export const httpRequestsTotal = new client.Counter({
  name: 'bff_http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

export const httpLatency = new client.Histogram({
  name: 'bff_http_request_duration_ms',
  help: 'HTTP request latency',
  labelNames: ['method', 'route', 'status'],
  buckets: [10, 25, 50, 100, 200, 500, 1000],
  registers: [register],
});

