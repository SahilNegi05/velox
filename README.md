<div align="center">

<br />

# ⚡ Velox

### Multi-Tenant Redis-as-a-Service — Built in Go

<p>
  <a href="#"><img src="https://img.shields.io/badge/Go-1.22+-00ADD8?style=flat-square&logo=go&logoColor=white" alt="Go Version" /></a>
  <a href="#"><img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" /></a>
  <a href="#"><img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" /></a>
  <a href="#"><img src="https://img.shields.io/badge/Docker-ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="MIT License" /></a>
</p>

<p><em>Spin up isolated Redis instances in seconds. Full RESP compatibility. Enterprise-grade multi-tenancy. Zero config.</em></p>

<br />

</div>

---

## What is Velox?

Velox is a production-ready, **multi-tenant caching platform** built from scratch in Go. It speaks the **Redis Serialization Protocol (RESP)**, so any Redis client works out of the box — no SDK changes required.

Each user gets their own fully isolated cache instance with:
- **Dedicated memory quota** and per-tenant key limits
- **Scoped API keys** for RESP authentication
- **Real-time metrics** — ops/sec, memory, key count, latency
- **Web dashboard** for management, monitoring, and billing

Velox is ideal as a learning reference for building SaaS infrastructure, or as a starting point for your own Redis-compatible service.

---

## Screenshots

> *Dashboard · Cache Browser · Metrics · API Keys*

| Dashboard | Cache Browser |
|-----------|---------------|
| ![Dashboard](https://placehold.co/700x420/0a0a12/7c3aed?text=Dashboard+Overview&font=montserrat) | ![Cache Browser](https://placehold.co/700x420/0a0a12/7c3aed?text=Live+Cache+Browser&font=montserrat) |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Public Internet                   │
└────────────────────────┬────────────────────────────┘
                         │ :3000
                  ┌──────▼──────┐
                  │    Nginx    │  TLS termination
                  │   Gateway   │  Security headers
                  └──┬──────┬───┘
                     │      │ /api/*
              SPA    │      │
          (React)    │  ┌───▼────────┐
                     │  │  REST API  │  JWT auth · Rate limit
                     │  │   :8080    │  Metrics · Billing
                     │  └───┬────────┘
                     │      │ internal only
                  ┌──▼──────▼────────┐
                  │   Cache Server   │  RESP protocol
                  │     :6380        │  Multi-tenant isolation
                  └──────────────────┘
                         │
                  ┌──────▼──────┐
                  │  PostgreSQL │  Tenant registry
                  │   (Neon)    │  Metrics · Auth · Billing
                  └─────────────┘
```

### Key Decisions

| Layer | Technology | Why |
|---|---|---|
| Cache Protocol | RESP (custom) | Redis client compatibility without Redis |
| Language | Go | Performance, goroutines, single binary |
| Database | PostgreSQL + sqlc | Type-safe queries, zero ORM overhead |
| Frontend | React 19 + Vite + TypeScript | Fast builds, type safety |
| Styling | Tailwind CSS v3 | Rapid, consistent dark-mode UI |
| Auth | JWT + bcrypt (cost 12) | Stateless API auth, secure password hashing |
| Billing | Stripe | Webhook-driven, industry standard |

---

## Features

- 🔌 **Full RESP Protocol** — Compatible with `redis-cli`, `ioredis`, `go-redis`, and any Redis client
- 🏢 **Multi-Tenant Isolation** — Separate memory quotas, key namespaces, and API keys per tenant
- 📊 **Real-Time Metrics** — Ops/sec, memory, latency, key count — stored in PostgreSQL, rendered via Recharts
- 🔑 **API Key Management** — Create, rotate, and revoke scoped keys; transmitted via `X-Cache-Api-Key` header
- 🖥️ **Web Dashboard** — Dark-mode SPA with auth, instance management, cache browser, and billing
- 🔒 **Security-First** — Config validation at startup, no hardcoded secrets, CORS, security headers (CSP, X-Frame-Options, Referrer-Policy)
- 💾 **Snapshot Persistence** — `encoding/gob` snapshots with CRC32 integrity, atomic rename, 3-generation rotation
- ⏱️ **Active Expiry** — Redis-style probabilistic TTL scanner (sample 20 → delete expired → repeat if >25%)
- 🐳 **Docker-First** — `docker compose up` gets you a full local stack in under a minute
- 💳 **Stripe Billing** — Plan tiers (Free / Pro / Enterprise), webhook-driven subscription lifecycle

---

## Getting Started

### Prerequisites

- [Go 1.22+](https://go.dev/dl/)
- [Node.js 20+](https://nodejs.org/)
- [Docker & Docker Compose](https://docs.docker.com/get-docker/)

### Quick Start (Docker)

```bash
# 1. Clone the repo
git clone https://github.com/SahilNegi05/velox.git
cd velox

# 2. Copy and configure environment
cp .env.example .env
# Edit .env — set DATABASE_URL and JWT_SECRET (min 64 chars)

# 3. Start everything
make docker-up

# 4. Open the dashboard
open http://localhost:3000
```

The stack starts:
| Service | Port | Description |
|---|---|---|
| **Web Dashboard** | `3000` | React SPA (via Nginx gateway) |
| **REST API** | Internal | Proxied via Nginx at `/api/` |
| **Cache Server** | Internal | RESP endpoint, not exposed publicly |

> **Note:** The API and cache server ports are not exposed to the host by design. All traffic flows through the Nginx gateway on port 3000.

### Local Development (without Docker)

```bash
# Terminal 1 — Cache server
export DATABASE_URL="postgres://..." JWT_SECRET="your-64-char-secret"
make run-server

# Terminal 2 — REST API
make run-api

# Terminal 3 — Web dashboard (hot reload)
make run-web
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in the required values:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `JWT_SECRET` | ✅ | Min 64 characters — used for HS512 token signing |
| `SERVER_ADDR` | | Cache server bind address (default: `:6380`) |
| `API_ADDR` | | API server bind address (default: `:8080`) |
| `SNAPSHOT_DIR` | | Path for snapshot files (default: `./data`) |
| `STRIPE_SECRET_KEY` | | Stripe API key (billing features) |
| `STRIPE_WEBHOOK_SECRET` | | Stripe webhook signing secret |
| `STRIPE_PRICE_PRO` | | Stripe Price ID for Pro tier |
| `STRIPE_PRICE_ENTERPRISE` | | Stripe Price ID for Enterprise tier |

> The server performs strict validation at startup and **refuses to start** if required variables are missing or insecure (e.g., JWT secret too short).

---

## API Reference

All endpoints are prefixed with `/api/v1`. Protected routes require `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/signup` | Create account |
| `POST` | `/auth/login` | Get access + refresh tokens |
| `POST` | `/auth/refresh` | Rotate access token |
| `POST` | `/auth/logout` | Revoke refresh token |
| `GET` | `/auth/me` | Get current session info |

### Tenants

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/tenants` | List user's cache instances |
| `POST` | `/tenants` | Create a new instance |
| `GET` | `/tenants/:id` | Get instance details |
| `DELETE` | `/tenants/:id` | Delete an instance |
| `GET` | `/tenants/:id/metrics` | Fetch real-time metrics |

### API Keys

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/tenants/:id/api-keys` | List keys for a tenant |
| `POST` | `/tenants/:id/api-keys` | Create a new API key |
| `DELETE` | `/tenants/:id/api-keys/:keyId` | Revoke a key |

### Cache Browser

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/tenants/:id/cache/keys` | List cache keys (pattern + limit) |
| `GET` | `/tenants/:id/cache/keys/:key` | Get key value + TTL + type |

> Cache browser endpoints require `X-Cache-Api-Key: <bjar_...>` header.

---

## Project Structure

```
velox/
├── cmd/
│   ├── api/            # REST API server entrypoint
│   ├── server/         # RESP cache server entrypoint
│   └── migrate/        # Database migration runner
├── internal/
│   ├── api/
│   │   ├── handlers/   # HTTP handlers (auth, tenants, metrics, billing, cache)
│   │   ├── middleware/  # JWT auth, rate limiting, CORS, logging
│   │   └── routes.go   # Route registration
│   ├── auth/           # Password hashing, JWT tokens
│   ├── config/         # Env-based config with startup validation
│   ├── database/
│   │   ├── migrations/ # SQL migration files
│   │   └── queries/    # sqlc annotated queries
│   ├── protocol/       # RESP parser, writer, connection handler
│   ├── store/          # Core in-memory engine (strings, lists, hashes, sets)
│   └── tenant/         # Multi-tenant manager, quota enforcement
├── web/                # React + Vite dashboard
│   └── src/
│       ├── api/        # TypeScript API client
│       ├── components/ # Reusable UI (Radix UI based)
│       ├── pages/      # Dashboard, landing, auth, docs
│       └── constants/  # App-wide config & copy
└── deployments/
    ├── docker/         # Dockerfiles + Nginx config
    └── docker-compose.yml
```

---

## How It Works

### RESP Connection Flow

```
1. Client:   *3\r\n$3\r\nSET\r\n$3\r\nfoo\r\n$3\r\nbar\r\n
2. Parser:   Command{Name: "SET", Args: ["foo", "bar"]}
3. Dispatch: store.ExecuteSet("foo", "bar", 0)
4. Store:    acquires write lock → stores in map → marks dirty
5. Writer:   +OK\r\n
6. Expiry:   background loop scans for expired keys every 100ms
7. Snapshot: background saves to disk every 60s when dirty > 0
```

### Snapshot Persistence

1. **Serialize** the store with `encoding/gob`
2. **Checksum** with CRC32 over deterministically-sorted data
3. **Atomic write** — write to `.tmp`, fsync, then `os.Rename`
4. **Rotate** — keep 3 generations: `.rdb`, `.rdb.backup.1`, `.rdb.backup.2`

### Metrics Pipeline

```
RESP command executes
    → Tenant metrics incremented atomically (ops, bytes, key count)
    → MetricsCollector flushes to PostgreSQL every 60s
    → Dashboard polls GET /tenants/:id/metrics
    → Recharts renders time-series graphs
```

---

## Makefile Targets

```bash
make build          # Build all Go binaries (server, api, migrate)
make test           # Run tests with -race detector
make run-server     # Start the RESP cache server
make run-api        # Start the REST API
make run-web        # Start the web dashboard in dev mode (hot reload)
make migrate        # Run database migrations
make docker-up      # Start full stack via Docker Compose
make docker-down    # Stop all containers
make docker-restart # Rebuild and restart
make docker-logs    # Tail all container logs
```

---

## Roadmap

### ✅ Completed

- [x] RESP protocol parser + writer
- [x] In-memory store: strings, lists, hashes, sets, sorted sets
- [x] Active + passive TTL expiry
- [x] Snapshot persistence with CRC32 integrity
- [x] Multi-tenant isolation with quota enforcement
- [x] PostgreSQL tenant registry (sqlc, pgx/v5)
- [x] JWT authentication + bcrypt password hashing
- [x] REST API with rate limiting, CORS, structured logging
- [x] Web dashboard — landing, auth, instances, metrics, API keys
- [x] Real-time metrics charts (Recharts)
- [x] Stripe billing integration (Free / Pro / Enterprise)
- [x] Cache browser (live key inspection via dashboard)
- [x] Security hardening — no hardcoded secrets, startup validation, security headers
- [x] Docker Compose stack with Nginx gateway
- [x] API key auth via `X-Cache-Api-Key` header (migrated from query params)

### 🔜 In Progress / Planned

- [ ] TLS for RESP listener
- [ ] Per-IP rate limiting on auth endpoints
- [ ] Pub/Sub (`SUBSCRIBE` / `PUBLISH`)
- [ ] Kubernetes manifests + Helm chart
- [ ] CLI management tool (`velox` binary)
- [ ] Prometheus metrics export endpoint
- [ ] Cluster mode (horizontal shard routing)
- [ ] Client library (`velox-go`, `velox-js`)
- [ ] CI/CD GitHub Actions pipeline

---

## Security

Velox follows security-first principles:

- **No hardcoded secrets** — all credentials must be in environment variables
- **Startup validation** — server refuses to start with weak or missing config
- **API key in headers** — `X-Cache-Api-Key` (not query params, which appear in server logs)
- **bcrypt cost 12** — password hashing with length guard
- **Nginx security headers** — CSP, X-Frame-Options (DENY), X-Content-Type-Options, Referrer-Policy, Permissions-Policy
- **Network isolation** — API and cache server not exposed on public ports; all traffic via Nginx
- **CORS** — configurable `ALLOWED_ORIGINS` for production environments

To report a security vulnerability, please email **security@velox.dev** (do not open a public issue).

---

## Contributing

Contributions are welcome! Please read the guidelines below before opening a PR.

1. **Fork** the repo and create a branch: `git checkout -b feat/my-feature`
2. **Follow** existing code style — `gofmt` for Go, ESLint for TypeScript
3. **Write tests** for new functionality (`make test` must pass)
4. **Commit** using [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, etc.
5. **Open a Pull Request** with a clear description of what changed and why

### Dev Setup

```bash
git clone https://github.com/SahilNegi05/velox.git && cd velox
go mod download
cd web && npm install && cd ..
cp .env.example .env   # then fill in DATABASE_URL + JWT_SECRET
make migrate
make run-server &
make run-api &
make run-web
```

---

## License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

---

<div align="center">

Built with ❤️ and Go &nbsp;·&nbsp; Designed for developers who care about performance

</div>