import { client, register } from './index';

export const cacheHits = new client.Counter({
  name: 'bff_cache_hits_total',
  help: 'Cache hits by type',
  labelNames: ['cache_type'], // redis | memory
  registers: [register],
});

export const cacheMisses = new client.Counter({
  name: 'bff_cache_misses_total',
  help: 'Cache misses by type',
  labelNames: ['cache_type'],
  registers: [register],
});

export const cacheLatency = new client.Histogram({
  name: 'bff_cache_operation_duration_ms',
  help: 'Cache operation latency',
  labelNames: ['cache_type', 'operation'],
  buckets: [1, 5, 10, 25, 50, 100],
  registers: [register],
});

export const cacheErrors = new client.Counter({
  name: 'bff_cache_errors_total',
  help: 'Cache operation errors',
  labelNames: ['cache_type', 'operation'],
  registers: [register],
});