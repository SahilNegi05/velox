# ByteJar — User & operator guide

This document is split in two: **what hosted customers receive** (no infrastructure on your side), and **how to run the open-source stack locally** (contributors & self-hosters only).

For database schema and migrations internals, see [DATABASE.md](./DATABASE.md).

---

## Introduction

**ByteJar** is a managed, multi-tenant cache platform:

- **Hosted product:** We operate the RESP cache fleet, REST API, durable storage, backups, and control plane. You get a **web console**, **per-deployment isolation**, **API keys**, metrics, and (depending on plan) billing. You connect from your applications with normal Redis clients—**not** with Docker Compose or our repository unless you explicitly self-host.
- **Technical shape:** Each deployment (tenant) has an isolated in-memory store. The cache speaks [RESP](https://redis.io/docs/reference/protocol-spec/) on TCP. The HTTP API handles users, tenants, keys, and metrics.

---

## Using ByteJar (hosted service)

### What you receive

| You get | You do **not** run |
|--------|---------------------|
| Web console (signup, deployments, API keys, metrics) | PostgreSQL, migrations, or `go run` |
| A **cache hostname and port** for your organization | Docker Compose from our repo |
| **REST API** base URL (public or private to your org) | Our database backups or cache nodes |
| **Deployment API keys** (`bjar_…`) for `AUTH` on the cache | Infrastructure patching |

### Getting started (customer)

1. **Create an account** (or accept an invite from your admin).
2. **Create a cache deployment** in the console (name + plan)—this is your isolated environment.
3. **Copy connection details**: cache **host** and **port** from the console or your onboarding email (your org may use a custom domain).
4. **Create an API key** for that deployment in the console. Save it immediately; the full secret is shown **once**.
5. **Connect from your app**: point your Redis client at that host/port, then `AUTH` with the API key (many clients use a “password” field).

Sanity check with `redis-cli` (replace placeholders):

```bash
redis-cli -h YOUR_CACHE_HOST -p YOUR_PORT
AUTH bjar_your_key_here
PING
```

### Authentication (hosted)

**REST API — JWT**

- `POST /api/v1/auth/signup` or `POST /api/v1/auth/login` returns `access_token`, `refresh_token`, and `expires_in`.
- Protected routes: `Authorization: Bearer <access_token>`.
- `POST /api/v1/auth/refresh` with `{ "refresh_token": "..." }` rotates the session.

**Cache — deployment API key**

- The cache does **not** accept your user JWT.
- After `AUTH` with a valid `bjar_…` key, commands apply only to that deployment’s data.
- Invalid keys: `WRONGPASS invalid username-password pair or user is disabled.`

### End-to-end (hosted, via console)

The path most teams use is entirely in the **console**: sign in → create deployment → create API key → configure the key in your app or `redis-cli` as above. No `curl` or repository access is required.

### End-to-end (optional — REST automation)

If you script tenant or key creation, set `BYTEJAR_API` to your organization’s public API base URL (not `localhost` unless you are developing the product itself):

```bash
export BYTEJAR_API="https://api.your-organization.com"
export BYTEJAR_CACHE_HOST="cache.your-organization.com"
export BYTEJAR_CACHE_PORT="6380"

curl -sS -X POST "$BYTEJAR_API/api/v1/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{"name":"Dev User","email":"dev@example.com","password":"hunter2hunter2"}' | tee /tmp/bj-signup.json

export ACCESS_TOKEN="$(jq -r .access_token /tmp/bj-signup.json)"

curl -sS -X POST "$BYTEJAR_API/api/v1/tenants" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"My App","plan":"free"}' | tee /tmp/bj-tenant.json

export TENANT_ID="$(jq -r .id /tmp/bj-tenant.json)"

curl -sS -X POST "$BYTEJAR_API/api/v1/tenants/$TENANT_ID/api-keys" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"automation"}' | tee /tmp/bj-apikey.json

export CACHE_API_KEY="$(jq -r .key /tmp/bj-apikey.json)"

redis-cli -h "$BYTEJAR_CACHE_HOST" -p "$BYTEJAR_CACHE_PORT" <<EOF
AUTH $CACHE_API_KEY
SET demo:hello "world"
GET demo:hello
EOF
```

---

## Appendix: Local development (open-source / self-host)

Use this section only if you **clone the repository** to contribute or to run ByteJar yourself. **Hosted customers can ignore everything below.**

### Prerequisites

- **Go** 1.24+ (see `go.mod`).
- **PostgreSQL** 14+ (Compose examples use 16-alpine).
- Optional: **Docker** with Compose v2, **redis-cli**, **curl**.

### Option A — Docker Compose (full stack)

From the repository root:

```bash
cd deployments
docker compose up --build
```

This starts Postgres, runs migrations once, then the cache server (`:6380`), API (`:8080`), and web UI (`:3000`).

### Option B — Native Go on the host

1. Start PostgreSQL (e.g. `docker compose up -d postgres` from `deployments/`).
2. Set `DATABASE_URL` and `JWT_SECRET` (32+ characters). Defaults in `internal/config/config.go` match local Compose (`bytejar` / `bytejar_dev` / `bytejar` DB).
3. From the **repository root**: `go run ./cmd/migrate/main.go`
4. Run `go run ./cmd/api/main.go` and `go run ./cmd/server/main.go` in separate terminals.
5. `curl -s http://localhost:8080/healthz`

### Local end-to-end (localhost)

With API on `http://localhost:8080` and cache on `localhost:6380`:

```bash
curl -sS -X POST http://localhost:8080/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Dev User","email":"dev@example.com","password":"hunter2hunter2"}' | tee /tmp/bj-signup.json

export ACCESS_TOKEN="$(jq -r .access_token /tmp/bj-signup.json)"

curl -sS -X POST http://localhost:8080/api/v1/tenants \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"My App","plan":"free"}' | tee /tmp/bj-tenant.json

export TENANT_ID="$(jq -r .id /tmp/bj-tenant.json)"

curl -sS -X POST "http://localhost:8080/api/v1/tenants/$TENANT_ID/api-keys" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"laptop-cli"}' | tee /tmp/bj-apikey.json

export CACHE_API_KEY="$(jq -r .key /tmp/bj-apikey.json)"

redis-cli -p 6380 <<EOF
AUTH $CACHE_API_KEY
SET demo:hello "world"
GET demo:hello
EOF
```

---

## Troubleshooting

### Hosted / application issues

| Symptom | Likely cause |
|---------|----------------|
| `WRONGPASS` after `AUTH` | Wrong or revoked API key, or deployment suspended |
| `NOAUTH` on `SET`/`GET` | Run `AUTH <bjar_…>` first |
| HTTP `401` | Missing/expired JWT on REST calls |

### Local / operator issues

| Symptom | Likely cause |
|---------|----------------|
| `migrate` cannot find migrations | Run from **repo root** |
| API `JWT secret too short` | `JWT_SECRET` must be ≥ 32 characters |
| DB connection refused | Postgres not running or bad `DATABASE_URL` |

---

## Related files (contributors)

- Configuration: `internal/config/config.go`
- HTTP routes: `internal/api/routes.go`
- JWT middleware: `internal/api/middleware/auth.go`
- Auth handlers: `internal/api/handlers/auth.go`
- Tenant and API key handlers: `internal/api/handlers/tenants.go`
- Cache `AUTH` resolution: `internal/tenant/cache_auth.go`, `internal/protocol/conn.go`
- Local stack: `deployments/docker-compose.yml`
