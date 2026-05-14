<p align="center">
  <img src="docs/bytejar-logo.png" alt="ByteJar Logo" width="180" />
</p>

<h1 align="center">ByteJar</h1>

<p align="center">
  <strong>A multi-tenant, Redis-compatible cache server built from scratch in Go</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#supported-commands">Commands</a> •
  <a href="#api-reference">API</a> •
  <a href="#deployment">Deployment</a> •
  <a href="#roadmap">Roadmap</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Go-1.24-00ADD8?style=flat-square&logo=go" alt="Go 1.24" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/Protocol-RESP-red?style=flat-square" alt="RESP" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="MIT License" />
</p>

---

## What is ByteJar?

**ByteJar** is a Redis-as-a-Service platform built entirely in Go. It implements the [RESP protocol](https://redis.io/docs/reference/protocol-spec/) from scratch, meaning any Redis client (`redis-cli`, `go-redis`, `ioredis`, etc.) can connect to it natively — no SDK swap required.

Each tenant gets a fully **isolated** in-memory data store with configurable quotas, per-tenant metrics, snapshot persistence, and a management REST API. Think of it as a lightweight, self-hostable alternative to Redis Cloud or AWS ElastiCache with a built-in billing and multi-tenancy layer.

```bash
# After creating a tenant API key (console or API; see docs/DEVELOPMENT.md):
redis-cli -p 6380
127.0.0.1:6380> AUTH bjar_xxxxxxxx...
OK
127.0.0.1:6380> SET user:1001 "Alice"
OK
127.0.0.1:6380> GET user:1001
"Alice"
127.0.0.1:6380> LPUSH queue:tasks "build" "test" "deploy"
(integer) 3
```

---

## Features

### 🏗️ Core Engine

- **In-memory key-value store** with strings, lists, hashes, and sets
- **RESP protocol parser** — works with `redis-cli` and all Redis client libraries
- **Snapshot persistence** with CRC32 checksums, atomic writes, and 3-level backup rotation
- **Active + passive expiry** — probabilistic background scanner (Redis algorithm) + lazy deletion on read
- **Thread-safe** — `sync.RWMutex` for concurrent readers, exclusive writers

### 🏢 Multi-Tenancy

- **Full tenant isolation** — each tenant gets a private `Store` instance
- **Resource quotas** — configurable limits per tenant (memory, keys, connections, ops/sec)
- **Lifecycle management** — Create → Active → Suspended → Deleted with connection draining
- **Lazy-loading** with double-checked locking for performance
- **PostgreSQL-backed registry** for durable tenant metadata

### 🔐 Security & Auth

- **JWT authentication** for the REST API
- **API key authentication** for RESP connections via `AUTH` command
- **Per-tenant connection isolation** — no cross-tenant data access
- **Password hashing** with bcrypt

### 📊 Observability

- **Per-tenant metrics** — memory, keys, connections, ops/sec
- **Time-series metrics storage** in PostgreSQL
- **Prometheus-compatible** metric exposition (planned)
- **Structured logging** with `slog`

### 🌐 REST API

- **Tenant CRUD** — create, list, update, delete tenants
- **Metrics endpoints** — real-time and historical metrics
- **API key management** — generate and revoke keys
- **Auth endpoints** — signup, login, token refresh

### 🖥️ Web Dashboard

- **React + TypeScript + Vite** frontend
- **Landing page** with live badge, terminal demo, and feature showcase
- **Auth pages** — signup and login
- **Documentation page** — in-app API reference
- **Tailwind CSS** styling with dark theme

### 💰 Billing (planned)

- **Plan-based quotas** — Free, Pro, Enterprise tiers
- **Stripe integration** — checkout, webhooks, subscription management
- **Usage-based billing** — metered by operations, memory, and keys

---

## Architecture

<img src="docs/arch.png" alt="ByteJar Architecture" width="100%" />

<!-- ```mermaid

graph TB
    %% ── Client Layer ──────────────────────────────────────────
    subgraph Clients["🖥️ Client Applications"]
        CLI_REDIS["redis-cli"]
        GO_REDIS["go-redis"]
        IOREDIS["ioredis"]
        WEB["Web Dashboard"]
        CLI_TOOL["ByteJar CLI"]
    end

    %% ── Protocol Layer ────────────────────────────────────────
    subgraph RESP_LAYER["⚡ Protocol Layer — TCP :6380"]
        PARSER["RESP Parser\n(parser.go)"]
        CONN["Connection Handler\n(conn.go)"]
        WRITER["RESP Writer\n(writer.go)"]
        PARSER --> CONN
        CONN --> WRITER
    end

    %% ── REST API Layer ────────────────────────────────────────
    subgraph API_LAYER["🌐 REST API — HTTP :8080"]
        MIDDLEWARE["Middleware Stack\nAuth · Rate Limit\nLogger · Recovery"]
        HANDLERS["Route Handlers\nTenants · Metrics\nAuth · Billing"]
        MIDDLEWARE --> HANDLERS
    end

    %% ── Tenant Manager ────────────────────────────────────────
    subgraph TM["🏢 Tenant Manager"]
        TM_MAP["In-Memory Tenant Map\n(double-checked locking)"]
        TM_LIFECYCLE["Lifecycle: Create → Active → Suspended → Deleted"]

        subgraph TENANTS["Isolated Tenant Instances"]
            subgraph TA["Tenant A"]
                STORE_A["Store"]
                QUOTA_A["Quota"]
                STATS_A["Stats"]
            end
            subgraph TB_T["Tenant B"]
                STORE_B["Store"]
                QUOTA_B["Quota"]
                STATS_B["Stats"]
            end
            subgraph TC["Tenant C"]
                STORE_C["Store"]
                QUOTA_C["Quota"]
                STATS_C["Stats"]
            end
        end

        TM_MAP --> TA
        TM_MAP --> TB_T
        TM_MAP --> TC
    end

    %% ── Persistence Layer ─────────────────────────────────────
    subgraph PERSIST["💾 Persistence Layer"]
        SNAPSHOT["Snapshot Engine\nencoding/gob\nCRC32 checksums\nAtomic writes\n3-level backups"]
        subgraph PG["PostgreSQL (pgx/v5)"]
            USERS_T[("users")]
            TENANTS_T[("tenants")]
            PLANS_T[("plans")]
            METRICS_T[("metrics_snapshots")]
        end
    end

    %% ── Background Workers ────────────────────────────────────
    subgraph BG["⏱️ Background Workers"]
        EXPIRY["Expiry Loop\n(every 100ms)"]
        SNAP_SCHED["Snapshot Scheduler\n(every 60s)"]
    end

    %% ── Connections ───────────────────────────────────────────
    CLI_REDIS & GO_REDIS & IOREDIS -->|"RESP\n(TCP)"| PARSER
    WEB & CLI_TOOL -->|"HTTP/JSON"| MIDDLEWARE

    CONN --> TM_MAP
    HANDLERS --> TM_MAP

    TA & TB_T & TC --> SNAPSHOT
    TM_MAP --> PG

    EXPIRY --> TENANTS
    SNAP_SCHED --> SNAPSHOT

    %% ── Styling ───────────────────────────────────────────────
    classDef clientStyle fill:#1e293b,stroke:#38bdf8,stroke-width:2px,color:#e2e8f0
    classDef respStyle fill:#0f172a,stroke:#22d3ee,stroke-width:2px,color:#67e8f9
    classDef apiStyle fill:#0f172a,stroke:#a78bfa,stroke-width:2px,color:#c4b5fd
    classDef tmStyle fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#c7d2fe
    classDef tenantStyle fill:#1e3a5f,stroke:#38bdf8,stroke-width:1px,color:#bae6fd
    classDef persistStyle fill:#1a2e05,stroke:#4ade80,stroke-width:2px,color:#bbf7d0
    classDef dbStyle fill:#3b0764,stroke:#c084fc,stroke-width:1px,color:#e9d5ff
    classDef bgStyle fill:#431407,stroke:#fb923c,stroke-width:2px,color:#fed7aa

    class CLI_REDIS,GO_REDIS,IOREDIS,WEB,CLI_TOOL clientStyle
    class PARSER,CONN,WRITER respStyle
    class MIDDLEWARE,HANDLERS apiStyle
    class TM_MAP,TM_LIFECYCLE tmStyle
    class STORE_A,QUOTA_A,STATS_A,STORE_B,QUOTA_B,STATS_B,STORE_C,QUOTA_C,STATS_C tenantStyle
    class SNAPSHOT persistStyle
    class USERS_T,TENANTS_T,PLANS_T,METRICS_T dbStyle
    class EXPIRY,SNAP_SCHED bgStyle
``` -->

---

## Tech Stack

| Layer                | Technology                   | Purpose                                      |
| -------------------- | ---------------------------- | -------------------------------------------- |
| **Core Engine**      | Go 1.24                      | High-performance, concurrent cache engine    |
| **Protocol**         | RESP (custom parser)         | Redis wire protocol compatibility            |
| **Database**         | PostgreSQL 16 + pgx/v5       | Tenant metadata, metrics, user data          |
| **Query Generation** | sqlc                         | Type-safe, compile-time SQL → Go code        |
| **Frontend**         | React 19 + TypeScript + Vite | Web dashboard and landing page               |
| **Styling**          | Tailwind CSS 3               | Utility-first CSS framework                  |
| **Persistence**      | encoding/gob + CRC32         | Snapshot serialization with integrity checks |
| **Containerization** | Docker + Docker Compose      | Development and production deployment        |
| **Orchestration**    | Kubernetes (manifests)       | Production auto-scaling and self-healing     |
| **CI/CD**            | GitHub Actions               | Automated testing, linting, and image builds |

---

## Project Structure

```
ByteJar/
├── cmd/                          # Application entry points
│   ├── server/main.go            #   Cache server (RESP TCP listener)
│   ├── api/main.go               #   REST API server
│   ├── cli/main.go               #   CLI management tool
│   └── migrate/main.go           #   Database migration runner
│
├── internal/                     # Private application code
│   ├── store/                    #   Core cache engine
│   │   ├── store.go              #     Thread-safe in-memory map + RWMutex
│   │   ├── value.go              #     Value types (String, List, Hash, Set)
│   │   ├── commands.go           #     Redis command handlers (GET, SET, DEL, etc.)
│   │   ├── persistence.go        #     Snapshot save/load with CRC32 checksums
│   │   └── expiry.go             #     Active expiry loop (Redis algorithm)
│   │
│   ├── protocol/                 #   RESP protocol implementation
│   │   ├── parser.go             #     RESP parser (arrays, bulk strings, integers)
│   │   ├── writer.go             #     RESP response writer
│   │   └── conn.go               #     Per-client connection handler + command dispatch
│   │
│   ├── tenant/                   #   Multi-tenancy layer
│   │   ├── manager.go            #     TenantManager (in-memory, lazy-loading)
│   │   ├── registry.go           #     TenantRegistry (PostgreSQL persistence)
│   │   └── errors.go             #     Tenant-specific error types
│   │
│   ├── database/                 #   Database layer
│   │   ├── postgres.go           #     pgxpool connection bootstrap
│   │   ├── migrations/           #     Raw SQL migration scripts
│   │   │   ├── 001_users.sql
│   │   │   ├── 002_tenants.sql
│   │   │   ├── 003_plans.sql
│   │   │   └── 004_metrics.sql
│   │   ├── queries/              #     sqlc-annotated SQL queries
│   │   └── db/                   #     Auto-generated Go code (DO NOT EDIT)
│   │
│   ├── api/                      #   REST API
│   │   ├── routes.go             #     HTTP route registration
│   │   ├── handlers/             #     Request handlers (tenants, auth, metrics, billing)
│   │   └── middleware/           #     Middleware (auth, logging, rate limit)
│   │
│   ├── auth/                     #   Authentication
│   │   ├── jwt.go                #     JWT token generation & verification
│   │   ├── password.go           #     bcrypt password hashing
│   │   └── apikey.go             #     API key generation & verification
│   │
│   ├── billing/                  #   Billing & payments
│   │   ├── stripe.go             #     Stripe SDK integration
│   │   ├── usage.go              #     Usage-based billing calculation
│   │   └── webhooks.go           #     Stripe webhook handler
│   │
│   ├── metrics/                  #   Observability
│   │   ├── collector.go          #     Metrics collection
│   │   ├── storage.go            #     PostgreSQL metrics persistence
│   │   ├── aggregator.go         #     Time-window aggregation
│   │   └── exporter.go           #     Prometheus exposition
│   │
│   └── config/                   #   Configuration
│       └── config.go             #     Environment-based config loader
│
├── pkg/                          # Public importable packages
│   └── client/client.go          #   Go client library for ByteJar
│
├── web/                          # Frontend (React + Vite + TypeScript)
│   ├── src/
│   │   ├── App.tsx               #     Router: Home, Login, Signup, Docs
│   │   ├── components/           #     Reusable UI components
│   │   ├── pages/                #     Page-level components
│   │   ├── constants/            #     Shared constants and copy
│   │   └── types/                #     TypeScript interfaces
│   ├── package.json
│   └── tailwind.config.js
│
├── deployments/                  # Infrastructure
│   ├── docker/                   #   Dockerfiles (server, api, web)
│   ├── docker-compose.yml        #   Full-stack local development
│   └── kubernetes/               #   K8s manifests (deployment, service, HPA)
│
├── docs/                         # Documentation
│   ├── API.md                    #   REST API reference
│   ├── DEPLOYMENT.md             #   Deployment guide
│   └── REDIS_COMMANDS.md         #   Supported Redis commands
│
├── scripts/                      # Automation
│   ├── setup.sh                  #   Initial setup script
│   ├── migrate.sh                #   Migration runner
│   └── backup.sh                 #   Backup script
│
├── tests/                        # Integration & E2E tests
├── DATABASE.md                   #   Database architecture documentation
├── Makefile                      #   Build, test, run targets
├── go.mod                        #   Go module definition
├── sqlc.yaml                     #   sqlc code generation config
└── .env.example                  #   Environment variable template
```

---

## Quick Start

For the **hosted product** (what customers use), **authentication**, and optional **REST automation**—plus an **appendix** for local/self-hosted development—see **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)**. The web UI at `/docs` matches that story for end users.

### Prerequisites

- **Go** 1.24+
- **PostgreSQL** 16+ (or Docker)
- **Node.js** 20+ (for the web dashboard)
- **sqlc** CLI (`go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest`)

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/ByteJar.git
cd ByteJar
```

### 2. Set Up the Database

```bash
# Option A: Start PostgreSQL with Docker
docker run -d --name bytejar-pg \
  -e POSTGRES_DB=bytejar \
  -e POSTGRES_USER=bytejar \
  -e POSTGRES_PASSWORD=bytejar_dev \
  -p 5432:5432 \
  postgres:16-alpine

# Set the connection string
export DATABASE_URL="postgres://bytejar:bytejar_dev@localhost:5432/bytejar?sslmode=disable"

# Run migrations
make migrate
```

### 3. Start the Cache Server

```bash
make build
./bin/server

# Or run directly
make run-server
```

```
2024/03/15 10:30:00 ByteJar listening on :6380
```

### 4. Connect with redis-cli

```bash
redis-cli -p 6380

127.0.0.1:6380> PING
PONG
127.0.0.1:6380> SET hello "world"
OK
127.0.0.1:6380> GET hello
"world"
127.0.0.1:6380> SET session:abc "user123" EX 3600
OK
127.0.0.1:6380> TTL session:abc
(integer) 3599
```

### 5. Start the Web Dashboard (optional)

```bash
cd web
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) to view the landing page.

---

## Supported Commands

ByteJar implements a growing subset of Redis commands. All commands follow Redis-exact RESP semantics.

### String Commands

| Command  | Syntax                       | Description                                                 |
| -------- | ---------------------------- | ----------------------------------------------------------- |
| `GET`    | `GET key`                    | Get the string value of a key                               |
| `SET`    | `SET key value [EX seconds]` | Set a key to a string value with optional TTL               |
| `DEL`    | `DEL key [key ...]`          | Delete one or more keys                                     |
| `EXISTS` | `EXISTS key`                 | Check if a key exists (returns 0 or 1)                      |
| `TTL`    | `TTL key`                    | Remaining TTL in seconds (-1 = no expiry, -2 = key missing) |
| `EXPIRE` | `EXPIRE key seconds`         | Set a TTL on an existing key                                |
| `KEYS`   | `KEYS pattern`               | List all keys (pattern matching planned)                    |

### List Commands

| Command | Syntax                        | Description                          |
| ------- | ----------------------------- | ------------------------------------ |
| `LPUSH` | `LPUSH key value [value ...]` | Prepend one or more values to a list |

### Hash Commands

| Command | Syntax                 | Description           |
| ------- | ---------------------- | --------------------- |
| `HSET`  | `HSET key field value` | Set a field in a hash |

### Server Commands

| Command   | Syntax           | Description                                         |
| --------- | ---------------- | --------------------------------------------------- |
| `PING`    | `PING [message]` | Health check — returns `PONG` or echoes the message |
| `AUTH`    | `AUTH token`     | Authenticate with tenant API key                    |
| `QUIT`    | `QUIT`           | Close the connection                                |
| `COMMAND` | `COMMAND`        | Minimal reply for `redis-cli` compatibility         |

> **Adding new commands** is straightforward:
>
> 1. Add an `Execute*` method in [`internal/store/commands.go`](internal/store/commands.go)
> 2. Add a `case` in [`internal/protocol/conn.go`](internal/protocol/conn.go)

---

## API Reference

The REST API runs on port `8080` and provides management endpoints for tenants, users, and metrics.

### Authentication

```
Authorization: Bearer <access_token>
```

### Endpoints

| Method   | Path                                  | Description          | Auth |
| -------- | ------------------------------------- | -------------------- | ---- |
| `POST`   | `/api/v1/auth/signup`                 | Create account       | No   |
| `POST`   | `/api/v1/auth/login`                  | Login (returns JWT)  | No   |
| `POST`   | `/api/v1/auth/refresh`                | Refresh access token | Yes  |
| `GET`    | `/api/v1/tenants`                     | List your tenants    | Yes  |
| `POST`   | `/api/v1/tenants`                     | Create a new tenant  | Yes  |
| `GET`    | `/api/v1/tenants/:id`                 | Get tenant details   | Yes  |
| `DELETE` | `/api/v1/tenants/:id`                 | Delete a tenant      | Yes  |
| `GET`    | `/api/v1/tenants/:id/metrics`         | Get tenant metrics   | Yes  |
| `POST`   | `/api/v1/tenants/:id/api-keys`        | Generate API key     | Yes  |
| `DELETE` | `/api/v1/tenants/:id/api-keys/:keyId` | Revoke API key       | Yes  |
| `GET`    | `/healthz`                            | Health check         | No   |

See [`docs/API.md`](docs/API.md) for full request/response schemas.

---

## Configuration

ByteJar is configured via environment variables. Copy `.env.example` to `.env` and customize:

| Variable                | Required | Default  | Description                         |
| ----------------------- | -------- | -------- | ----------------------------------- |
| `DATABASE_URL`          | Yes      | —        | PostgreSQL connection string        |
| `SERVER_ADDR`           | No       | `:6380`  | TCP address for the cache server    |
| `API_ADDR`              | No       | `:8080`  | HTTP address for the REST API       |
| `SNAPSHOT_DIR`          | No       | `./data` | Directory for snapshot files        |
| `JWT_SECRET`            | Yes      | —        | Secret key for JWT signing          |
| `STRIPE_SECRET_KEY`     | No       | —        | Stripe API key (for billing)        |
| `STRIPE_WEBHOOK_SECRET` | No       | —        | Stripe webhook signing secret       |
| `SENTRY_DSN`            | No       | —        | Sentry error tracking DSN           |
| `LOG_LEVEL`             | No       | `info`   | Log level: debug, info, warn, error |
| `LOG_FORMAT`            | No       | `text`   | Log format: text or json            |

---

## Deployment

### Docker Compose (Recommended for Development)

```bash
docker compose -f deployments/docker-compose.yml up -d
```

This starts:

- **PostgreSQL** on port `5432`
- **ByteJar Cache Server** on port `6380`
- **REST API** on port `8080`
- **Web Dashboard** on port `3000`

### Kubernetes (Production)

```bash
kubectl create namespace bytejar
kubectl create secret generic bytejar-secrets \
  --from-literal=database-url="$DATABASE_URL" \
  --from-literal=jwt-secret="$JWT_SECRET" \
  -n bytejar

kubectl apply -f deployments/kubernetes/ -n bytejar
```

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the full production deployment guide.

### Build from Source

```bash
# Build all binaries
make build

# Outputs:
#   bin/server   — Cache server
#   bin/api      — REST API server
#   bin/cli      — CLI management tool
#   bin/migrate  — Database migration runner
```

---

## Database

ByteJar uses a modern Go database stack with **zero ORMs**:

- **`pgx/v5` + `pgxpool`** — High-performance PostgreSQL driver with native type support
- **`sqlc`** — Compiles SQL queries into type-safe Go functions at build time
- **File-based migrations** — Simple `.sql` files executed in lexicographic order

### Schema

```sql
-- Users (authentication)
CREATE TABLE users (
    id            VARCHAR(64)  PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    email         VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMP    DEFAULT NOW()
);

-- Tenants (multi-tenancy)
CREATE TABLE tenants (
    id              VARCHAR(64) PRIMARY KEY,
    user_id         VARCHAR(64) REFERENCES users(id),
    name            VARCHAR(255) NOT NULL,
    status          VARCHAR(20)  DEFAULT 'active',
    max_memory      BIGINT NOT NULL,
    max_keys        BIGINT NOT NULL,
    max_connections  INT    NOT NULL,
    max_ops_per_sec  INT    NOT NULL,
    created_at      TIMESTAMP DEFAULT NOW(),
    deleted_at      TIMESTAMP
);
```

### Workflow

```bash
# 1. Write a new migration
vi internal/database/migrations/005_feature.sql

# 2. Write annotated queries
vi internal/database/queries/feature.sql

# 3. Generate Go code
sqlc generate

# 4. Apply migrations
make migrate
```

See [`DATABASE.md`](DATABASE.md) for the full database architecture documentation.

---

## How It Works

### Data Flow (RESP Connection)

```
1. Client sends:  *3\r\n$3\r\nSET\r\n$3\r\nfoo\r\n$3\r\nbar\r\n
2. Parser.Parse() → Command{Name: "SET", Args: ["foo", "bar"]}
3. conn.executeCommand() dispatches to store.ExecuteSet("foo", "bar", 0)
4. Store.Set() acquires write lock → stores in map → marks dirty
5. Writer writes: +OK\r\n
6. Background: ExpiryLoop scans for expired keys every 100ms
7. Background: SnapshotScheduler saves to disk every 60s if dirty > 0
```

### Persistence

Snapshots use `encoding/gob` for serialization and CRC32 for integrity:

1. **Serialize** the entire store map with `gob.Encode`
2. **Calculate** CRC32 checksum over the deterministically-sorted data
3. **Write** to a `.tmp` file, then `fsync`, then atomic `rename`
4. **Rotate** backup files: `snapshot.rdb.backup.1` → `.backup.2` → `.backup.3`

On startup, the server loads the latest snapshot. If it's missing or corrupt, it starts with an empty store.

### Active Expiry (Redis Algorithm)

The expiry loop mirrors Redis's probabilistic strategy:

1. Every 100ms, sample 20 random keys
2. Delete any that are expired
3. If >25% of the sample was expired, repeat immediately
4. Otherwise, wait for the next tick

This self-corrects during mass-expiry events without doing a full scan.

---

## Makefile Targets

```bash
make build        # Build all binaries (server, api, cli, migrate)
make test         # Run all tests with race detector
make run-server   # Start the cache server
make run-api      # Start the REST API
make run-web      # Start the web dashboard (dev mode)
make migrate      # Run database migrations
```

---

## Roadmap

- [x] In-memory store with strings, lists, hashes, sets
- [x] Full RESP protocol parser
- [x] Snapshot persistence with CRC32 integrity
- [x] Active + passive key expiry
- [x] Multi-tenant isolation with TenantManager
- [x] PostgreSQL tenant registry with sqlc
- [x] Tenant lifecycle (create → suspend → delete)
- [x] REST API server structure
- [x] Web dashboard (landing page, auth pages)
- [ ] Complete middleware stack (rate limiting, auth, logging)
- [ ] JWT authentication flow
- [ ] API key management for RESP connections
- [ ] Metrics collection and dashboards
- [ ] Stripe billing integration
- [ ] CLI management tool
- [ ] Docker + Kubernetes deployment
- [ ] CI/CD pipeline
- [ ] TLS encryption
- [ ] Pub/Sub support
- [ ] Cluster mode

---

## Contributing

Contributions are welcome! Here's how to get started:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m 'Add amazing feature'`
4. **Push** to the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

### Development Setup

```bash
# Clone your fork
git clone https://github.com/your-username/ByteJar.git
cd ByteJar

# Install dependencies
go mod download
cd web && npm install && cd ..

# Start PostgreSQL
docker run -d --name bytejar-pg \
  -e POSTGRES_DB=bytejar -e POSTGRES_USER=bytejar \
  -e POSTGRES_PASSWORD=bytejar_dev -p 5432:5432 \
  postgres:16-alpine

# Run migrations
export DATABASE_URL="postgres://bytejar:bytejar_dev@localhost:5432/bytejar?sslmode=disable"
make migrate

# Run tests
make test

# Start the server
make run-server
```

### Code Style

- Go: Follow standard `gofmt` formatting. Run `golangci-lint run` before committing.
- TypeScript: Follow ESLint rules configured in the project.
- SQL: Use `IF NOT EXISTS` guards for idempotent migrations.
- Commits: Use [Conventional Commits](https://www.conventionalcommits.org/) format.

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with ❤️ in Go
</p>
