# Architecture

The service is a stateless BFF built on Fastify (Node.js 24, TypeScript). It calls upstream REST APIs, combines and reshapes their responses, and returns a compact, client-oriented payload.

## Request flow

```text
Client
  ↓  GET /mobile/v1/user/:userId/summary
Fastify app: rate limit → CORS → schema validation → HTTP metrics
  ↓
Route → Controller
  ↓  parallel calls (Promise.all)
Services (albums, posts)
  ↓  circuit breaker → cache → HTTP client (timeouts, retries)
Upstream API
  ↓
Mapper (json-builder projection)
  ↓
Client response
```

## Layers

| Layer | Location | Responsibility |
|---|---|---|
| Entry point | [src/server.ts](src/server.ts), [src/app.ts](src/app.ts) | Starts the server, registers plugins and routes, graceful shutdown on `SIGINT`/`SIGTERM`/`SIGQUIT`. |
| Config | [src/config/env.ts](src/config/env.ts) | Loads and validates environment variables with Zod. The service fails to start if config is invalid. |
| Routes | [src/routes/v1/](src/routes/v1/) | Declares endpoints and their input schemas. No logic. |
| Controllers | [src/controllers/](src/controllers/) | Orchestrates a request: calls services in parallel and passes results to the mapper. |
| Mappers | `src/controllers/*/mapper.ts` | Shapes the response for the client using a declarative projection schema. |
| Services | [src/services/upstreamAPI/](src/services/upstreamAPI/) | One folder per upstream resource. `client.ts` makes the HTTP call, `service.ts` adds caching and a circuit breaker, `types.ts` describes the upstream model. |
| Utilities | [src/utils/](src/utils/) | HTTP client, cache, circuit breaker. |
| Projection library | [src/lib/json-builder/](src/lib/json-builder/) | Generic JSON-to-JSON projection used by mappers. |
| Observability | [src/observability/](src/observability/) | Prometheus metrics and the `/metrics` endpoint. Details in [src/observability/README.md](src/observability/README.md). |

## Key components

### HTTP client

[src/utils/httpClient.ts](src/utils/httpClient.ts) — a wrapper around `undici` with a shared connection pool (keep-alive, up to 100 connections).

- Per-attempt timeout: 3 s (5 s for requests marked `critical`).
- Retries: up to 2 (3 for `critical`) with exponential backoff and jitter. Only timeouts and 5xx responses are retried; 4xx and invalid JSON are not.
- An overall deadline across all attempts: 2 × the per-attempt timeout.
- Latency, errors and retries are recorded as upstream metrics.

### Cache

[src/utils/withCache.ts](src/utils/withCache.ts) — read-through cache with a short TTL (currently 120 s).

- Backend is chosen by `CACHE_CLIENT`: Redis in production, in-memory in development.
- Concurrent requests for the same key share one in-flight upstream call (request coalescing).
- Cache errors never fail a request: on error the cache is skipped and the upstream is called.

### Circuit breaker

[src/utils/circuitBreaker.ts](src/utils/circuitBreaker.ts) — `opossum`-based, one breaker per upstream operation.

- Opens at 50% errors, retries after 10 s (half-open).
- When open, requests fail fast instead of waiting for a broken upstream.
- State, errors and fallbacks are exported as metrics.

### Projection (json-builder)

[src/lib/json-builder/](src/lib/json-builder/) — describes the response shape declaratively instead of writing mapping code by hand.

Supported directives: `$path`, `$map`, `$slice`, `$transform`, `$default`, `$required`, `$logMissing`.

Two modes:

- `soft` — missing fields and failed transforms are logged, the response is still returned.
- `strict` — the same cases throw an error.

## Cross-cutting concerns

- **Rate limiting** — per client IP, configured by `RATE_LIMIT`. `/metrics` has its own limit (`METRICS_RATE_LIMIT`).
- **CORS** — in production restricted to `ALLOWED_ORIGINS`; open in development.
- **Logging** — Fastify's built-in logger (pino) with a request ID per request. The `Authorization` header is redacted.
- **Metrics** — HTTP, upstream, cache, circuit breaker and Node.js runtime metrics at `GET /metrics`.

## Configuration

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port. |
| `DESKTOP_API_URL` | Base URL of the upstream API. |
| `CACHE_CLIENT` | `redis` or `memory` (default `memory`). |
| `REDIS_URL` | Redis connection string, used when `CACHE_CLIENT=redis`. |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed origins (production). |
| `RATE_LIMIT` | Requests per IP per minute for API routes. |
| `METRICS_RATE_LIMIT` | Requests per IP per minute for `/metrics`. |

In development, variables are loaded from `.env.local`; in production they come from the environment (`.env.production` via Docker Compose). See [.env.example](.env.example).

## Deployment

- [Dockerfile](Dockerfile) — multi-stage build; the runtime image contains only production dependencies and compiled `dist/`, and runs as a non-root user.
- [docker-compose.yml](docker-compose.yml) — runs the BFF and Redis.

## Adding a new endpoint

1. Add the upstream path to [src/constants/endpoints.ts](src/constants/endpoints.ts).
2. Create a service in `src/services/upstreamAPI/<resource>/` (`types.ts`, `client.ts`, `service.ts` with `withCache` and `createBreaker`).
3. Create a controller and a mapper in `src/controllers/<feature>/`.
4. Register the route and its schema in `src/routes/v1/<feature>/` and add it to [src/routes/v1/index.ts](src/routes/v1/index.ts).

## Known gaps

- The circuit breaker timeout (3 s) equals the HTTP client's per-attempt timeout, so retries after a slow first attempt are cut off by the breaker.
- The `bff_upstream_fanout` metric is declared but not registered or recorded.
- There is no custom error handler: upstream failures reach the client as a generic 500.
- No tests.
