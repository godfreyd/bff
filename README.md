# BFF Proxy Server

![BFF Architecture](docs/img/bff.png)

## What is BFF?

**BFF (Backend For Frontend)** is not just another layer between client and server. It is a middle service that:

* adapts data for the client,
* defines strategies for how data should work together,
* prepares data for a new type of communication between client and backend.

In our case, it is for the mobile client.

[Pattern: Backends For Frontends by Sam Newman](https://samnewman.io/patterns/architectural/bff/)

[The Back-end for Front-end Pattern (BFF) by Phil Calcado](https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html)

[bff-patterns.com](https://bff-patterns.com)

### Problems BFF solves:

1. **Over-fetching** – when the frontend needs only `user_name` and `user_surname`, but the backend sends the full user model with roles, permissions, and settings. The frontend has to pick only the needed data.
2. **Under-fetching** – when multiple endpoints are needed to get the correct data for the client. The frontend has to make several requests and merge data manually.

## BFF Best Practices

* **Stack:** TypeScript / JavaScript.
* **Light service** — no business logic, only data adaptation.
	- Shape (form) — this is BFF's zone
	- Semantics / business meaning — this is taboo for BFF

	BFF is allowed to change structure, not meaning.
	If a transformation could be wrong, it doesn’t belong here.

* **Caching** — use caching capabilities to improve response times for frequently requested data. Avoid long TTLs, as BFF is generally a stateless service.
* **API contract** — single source of truth for the frontend.
* **Do not proxy data directly**.

	**Good approach:**

	```text
	Desktop REST (Internal APIs)
	↓
	BFF Node.js, stateless (map OR normalize)
	↓
	Mobile REST
	```

	**Bad approach:**

	```text
	Desktop REST
	↓
	BFF Node.js, stateless (without map OR normalize)
	↓
	Mobile REST
	```

* **Request tracing** with `reqId`.
* **No direct DB access** — only through services.
* **Minimum external dependencies** → fewer security risks.
* **Retry policy:** no more than 2 retries. If BFF fails, use the real API endpoint as fallback.
* **Monitor and Optimize:** regularly review workflow execution metrics to identify and resolve performance bottlenecks.

## Antipatterns

- ❌ WebSocket through BFF
- ❌ Long Redis TTLs
- ❌ JSON payloads larger than 50 KB
- ❌ BFF without fan-out limits
- ❌ `await` inside a loop
- ❌ BFF accessing the database
- ❌ BFF containing business logic
- ❌ BFF without timeouts

## Quick Start

```bash
pnpm install
# Production mode
pnpm run docker:up
# Development mode
pnpm run dev
```

Testing endpoint:

```bash
curl http://localhost:3000/mobile/v1/user/1/summary

# OR call the function
call_users() {
  for i in {1..10}; do
    echo "Calling user $i"
    curl -s http://localhost:3000/mobile/v1/user/$i/summary
    echo
    sleep 0.5
  done
}
```

## Logging

BFF logs **only the important things**:

1. Checking responses from main API endpoints (transaction time).
2. Request statistics: total count, latency, and other metrics.

