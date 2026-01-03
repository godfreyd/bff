import { client, register } from './index';

export const breakerState = new client.Gauge({
  name: 'circuit_breaker_state',
  help: 'Circuit breaker state (0=closed, 1=open, 2=halfOpen)',
  labelNames: ['name'],
  registers: [register],
});

export const breakerErrors = new client.Counter({
  name: 'circuit_breaker_errors_total',
  help: 'Total circuit breaker errors',
  labelNames: ['name'],
  registers: [register],
});

export const breakerFallbacks = new client.Counter({
  name: 'circuit_breaker_fallbacks_total',
  help: 'Total fallback executions',
  labelNames: ['name'],
  registers: [register],
});
