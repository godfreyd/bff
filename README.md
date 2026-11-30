# BFF Proxy Server

> How this service is built: [ARCHITECTURE.md](ARCHITECTURE.md)

![BFF Architecture](docs/img/bff.png)

## What is BFF?

**BFF (Backend For Frontend)** is an architectural pattern in which each client type gets its own dedicated backend service. It is not just another layer between client and server. A BFF:

* adapts data to the needs of a specific client,
* defines how data from several sources is combined,
* gives the client an API designed around its use cases rather than around the internal services.

Further reading:

* [Pattern: Backends For Frontends by Sam Newman](https://samnewman.io/patterns/architectural/bff/)
* [The Back-end for Front-end Pattern (BFF) by Phil Calcado](https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html)
* [bff-patterns.com](https://bff-patterns.com)

### Problems BFF solves

1. **Over-fetching** – the client needs only `user_name` and `user_surname`, but the backend returns the full user model with roles, permissions and settings. Without a BFF, the client has to filter the data itself.
2. **Under-fetching** – the client needs data from several endpoints. Without a BFF, it has to make several requests and merge the results itself.

## Best Practices

* **Light service** — no business logic, only data adaptation.
	- Shape (form) is the BFF's responsibility.
	- Semantics (business meaning) is not.

	A BFF may change the structure of data, not its meaning.
	If a transformation could be wrong, it does not belong in the BFF.

* **Caching** — cache frequently requested data to improve response times. Keep TTLs short: a BFF should stay stateless.
* **API contract** — the BFF's API is the single source of truth for its client.
* **Do not proxy data as is** — every response should be mapped or normalized for the client.

	**Good:**

	```text
	Internal APIs
	↓
	BFF, stateless (map OR normalize)
	↓
	Client API
	```

	**Bad:**

	```text
	Internal APIs
	↓
	BFF, stateless (pass-through, no map OR normalize)
	↓
	Client API
	```

* **Request tracing** with a request ID (`reqId`).
* **No direct database access** — only through upstream services.
* **Minimal external dependencies** — fewer security risks.
* **Retry policy** — no more than 2 retries. If the BFF fails, the client can fall back to the upstream API.
* **Monitor and optimize** — regularly review latency and error metrics to find and fix bottlenecks.

## Antipatterns

- ❌ WebSocket through the BFF
- ❌ Long cache TTLs
- ❌ JSON payloads larger than 50 KB
- ❌ Fan-out without limits
- ❌ `await` inside a loop
- ❌ Database access from the BFF
- ❌ Business logic in the BFF
- ❌ Upstream calls without timeouts

## Quick Start

**Tab 1 — run the service**

```bash
pnpm install

# Development (reads .env.local)
pnpm run dev

# Or production in Docker (reads .env.production, starts Redis)
pnpm run docker:up
```

Create `.env.local` / `.env.production` from [.env.example](.env.example) first.

**Tab 2 — watch logs and metrics**

```bash
# Logs (Docker)
docker compose logs -f bff

# Metrics, refreshed every 2 s
watch -n 2 "curl -s http://localhost:3000/metrics | grep '^bff_http'"
```

Both run commands also print logs in Tab 1. `docker compose logs -f bff` shows only the BFF, without Redis.

**Check the endpoint**

```bash
curl http://localhost:3000/mobile/v1/user/1/summary
```

## Logging

The BFF logs **only what matters**:

1. Upstream API responses and their latency.
2. Request statistics: total count, latency and other metrics.
