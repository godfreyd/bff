import { client, register } from './index';

export const upstreamLatency = new client.Histogram({
  name: 'bff_upstream_duration_ms',
  help: 'Upstream API latency',
  labelNames: ['service', 'endpoint', 'status'],
  buckets: [100, 300, 500, 1000, 2000, 5000],
  registers: [register],
});

export const upstreamErrors = new client.Counter({
  name: 'bff_upstream_errors_total',
  help: 'Upstream API errors',
  labelNames: ['service', 'endpoint'],
  registers: [register],
});

export const upstreamRetries = new client.Counter({
  name: 'bff_upstream_retries_total',
  help: 'Total number of retry attempts',
  labelNames: ['service', 'endpoint'],
  registers: [register],
});

export const upstreamRequestsPerBffRequest = new client.Histogram({
  name: 'bff_upstream_fanout',
  help: 'Number of upstream requests per BFF request',
  labelNames: ['route'],
  buckets: [1, 2, 3, 5, 10],
});