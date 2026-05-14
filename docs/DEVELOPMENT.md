# ByteJar — Developer guide

This guide covers local development setup, how authentication works across the HTTP API and the RESP cache server, and a complete end-to-end walkthrough you can run with `curl` and `redis-cli`.

For database internals and migrations workflow, see [DATABASE.md](../DATABASE.md).

---

## Introduction

**ByteJar** is a multi-tenant cache platform written in Go:

- **Cache server** (`cmd/server`): speaks the Redis wire protocol ([RESP](https://redis.io/docs/reference/protocol-spec/)) on TCP (default `:6380`). Clients use `redis-cli` or any Redis client library.
- **HTTP API** (`cmd/api`): signup/login, JWT-protected tenant and API-key management, metrics, and optional Stripe billing.
- **PostgreSQL**: users, tenants, API keys (hashed), refresh tokens, plans, metrics snapshots, and billing-related tables.

Tenants are isolated in memory: after you authenticate to the cache with a **tenant API key**, all `SET`/`GET`/… commands apply to that tenant’s store only.

---

## Getting started

### Prerequisites

- **Go** 1.24+ (see `go.mod`).
- **PostgreSQL** 14+ (the repo targets 16; `deployments/docker-compose.yml` uses 16-alpine).
- Optional: **Docker** with Compose v2, **redis-cli**, and **curl**.

### Option A — Docker Compose (full stack)

From the repository root:

```bash
cd deployments
docker compose up --build
```

This starts Postgres, runs migrations once (`migrate` service), then the cache server (`:6380`), API (`:8080`), and web UI (`:3000`). Database URL and JWT secret are already set inside Compose.

- API base URL: `http://localhost:8080`
- Cache: `redis-cli -p 6380`

### Option B — Native Go (API + server on the host)

**1. Start PostgreSQL** with database `bytejar`, user `bytejar`, password `bytejar_dev`, listening on `localhost:5432` (matches the default DSN below). The quickest way is still Compose with only Postgres:

```bash
cd deployments
docker compose up -d postgres
```

Wait until `pg_isready` succeeds (Compose healthcheck handles this).

**2. Environment variables**

| Variable | Required | Purpose |
|----------|----------|---------|
| `DATABASE_URL` | Recommended | PostgreSQL DSN. Default in code matches local Compose: `postgres://bytejar:bytejar_dev@127.0.0.1:5432/bytejar?sslmode=disable` |
| `JWT_SECRET` | Yes for API | HMAC secret for access tokens; **minimum 32 characters** |
| `API_ADDR` | No | HTTP listen address (default `:8080`) |
| `SERVER_ADDR` | No | RESP server listen address (default `:6380`) |
| `SNAPSHOT_DIR` | No | Snapshot directory for the cache server (default `./data`) |
| `STRIPE_*` | No | Only if you exercise billing routes |

Example for a local shell:

```bash
export DATABASE_URL="postgres://bytejar:bytejar_dev@127.0.0.1:5432/bytejar?sslmode=disable"
export JWT_SECRET="dev-secret-change-in-production-min-32-chars!!"
```

**3. Apply database migrations**

From the **repository root** (required so `internal/database/migrations` resolves):

```bash
make migrate
# equivalent:
go run ./cmd/migrate/main.go
```

**4. Run the HTTP API and cache server** (two terminals):

```bash
make run-api
```

```bash
make run-server
```

**5. Health checks**

```bash
curl -s http://localhost:8080/healthz
curl -s http://localhost:8080/readyz
```

---

## Authentication

ByteJar uses **two different credential types** depending on which surface you call.

### 1. HTTP API — users and JWTs

- **Signup:** `POST /api/v1/auth/signup` with JSON `{ "name", "email", "password" }`. Password must be at least **12** characters. Response includes `access_token`, `refresh_token`, and `expires_in` (seconds).
- **Login:** `POST /api/v1/auth/login` with `{ "email", "password" }` — same token shape.
- **Refresh:** `POST /api/v1/auth/refresh` with `{ "refresh_token" }` — rotates the refresh token.
- **Logout:** `POST /api/v1/auth/logout` with optional `{ "refresh_token" }` — revokes that refresh session (best-effort).

Protected routes expect:

```http
Authorization: Bearer <access_token>
```

If the header is missing or the JWT is invalid/expired, the API returns `401` with JSON `{"error":"invalid or expired token"}`.

JWTs are short-lived (15 minutes in the current handler implementation). Use the refresh endpoint or log in again for long sessions.

### 2. RESP cache server — tenant API keys

The cache server does **not** accept your user JWT. Instead:

1. Create a **tenant** via the API (`POST /api/v1/tenants`).
2. Create an **API key** for that tenant (`POST /api/v1/tenants/{id}/api-keys`).
3. The response returns a **raw key once** (prefix `bjar_`). Only a SHA-256 hash is stored in PostgreSQL.

Connect with `redis-cli` (or any client), then:

```text
AUTH bjar_<hex...>
```

On success the server responds `OK` and binds the connection to that key’s **tenant ID** (internal `t_…` id). All subsequent commands use that tenant’s isolated store.

- Wrong or revoked key: Redis-compatible error `WRONGPASS invalid username-password pair or user is disabled.`
- Keys must start with `bjar_` and exist in the `api_keys` table for an **active** tenant with `deleted_at IS NULL`.

---

## End-to-end flow

This script assumes the API on `http://localhost:8080` and the cache on `localhost:6380`, with migrations applied and both processes running.

### Step 1 — Sign up and capture the access token

```bash
curl -sS -X POST http://localhost:8080/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Dev User","email":"dev@example.com","password":"hunter2hunter2"}' | tee /tmp/bj-signup.json
```

Extract the access token (with `jq`):

```bash
export ACCESS_TOKEN="$(jq -r .access_token /tmp/bj-signup.json)"
```

### Step 2 — Create a tenant

```bash
curl -sS -X POST http://localhost:8080/api/v1/tenants \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"My App","plan":"free"}' | tee /tmp/bj-tenant.json
```

```bash
export TENANT_ID="$(jq -r .id /tmp/bj-tenant.json)"
```

### Step 3 — Issue a cache API key

```bash
curl -sS -X POST "http://localhost:8080/api/v1/tenants/${TENANT_ID}/api-keys" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"laptop-cli"}' | tee /tmp/bj-apikey.json
```

```bash
export CACHE_API_KEY="$(jq -r .key /tmp/bj-apikey.json)"
```

**Important:** this is the only time the full key is returned. Store it in a password manager or shell-only variable.

### Step 4 — Use the cache with redis-cli

```bash
redis-cli -p 6380 <<EOF
AUTH $CACHE_API_KEY
SET demo:hello "world"
GET demo:hello
EOF
```

You should see `OK`, then `OK` for `SET`, then `"world"` for `GET`.

### Step 5 — (Optional) List tenants and keys over HTTP

```bash
curl -sS http://localhost:8080/api/v1/tenants \
  -H "Authorization: Bearer $ACCESS_TOKEN" | jq .
```

```bash
curl -sS "http://localhost:8080/api/v1/tenants/${TENANT_ID}/api-keys" \
  -H "Authorization: Bearer $ACCESS_TOKEN" | jq .
```

List responses show **prefixes** only, not the full secret.

---

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| `migrate` cannot find migrations | Run from **repo root**, not `cmd/migrate` |
| API `JWT init failed: JWT secret too short` | Set `JWT_SECRET` to at least 32 bytes |
| Cache `WRONGPASS` after `AUTH` | Wrong key, revoked key, deleted tenant, or key missing `bjar_` prefix |
| `NOAUTH Authentication required` on `SET`/`GET` | Run `AUTH <api-key>` first |
| DB connection refused | Postgres not running or `DATABASE_URL` host/port wrong |

---

## Related files

- Configuration: `internal/config/config.go`
- HTTP routes: `internal/api/routes.go`
- JWT middleware: `internal/api/middleware/auth.go`
- Auth handlers: `internal/api/handlers/auth.go`
- Tenant and API key handlers: `internal/api/handlers/tenants.go`
- Cache `AUTH` resolution: `internal/tenant/cache_auth.go`, `internal/protocol/conn.go`
- Local stack: `deployments/docker-compose.yml`
