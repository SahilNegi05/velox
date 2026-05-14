# ByteJar Database Setup & Architecture

This document tracks how PostgreSQL is configured, evolved, and accessed within the ByteJar project. It is intended for new engineers joining the project or anyone modifying the database layer.

---

## Architecture Overview

### The Tech Stack

We use a modern, minimalist Go database stack:

- **Driver & Pooling:** [`jackc/pgx/v5`](https://github.com/jackc/pgx)
  We use `pgxpool` rather than the standard library `database/sql`. It is significantly faster, supports native PostgreSQL types (JSONB, arrays), and safely manages concurrent connection pooling.
- **SQL code generation:** [`sqlc-dev/sqlc`](https://sqlc.dev/)
  We do **not** use an ORM (like Gorm) and we do **not** use runtime reflection (like sqlx). Instead, we write raw SQL, and `sqlc` generates type-safe Go structs and functions ahead of time.
- **Migrations:** Custom lightweight Go runner
  Instead of importing a heavy migration tool, we use a simple script (`cmd/migrate/main.go`) that executes raw `.sql` files in lexicographic order.

---

## Directory Layout

The database code lives strictly within `internal/database/`.

```text
internal/database/
├── postgres.go         # Bootstraps the pgxpool.Pool and pings the DB
├── migrations/         # Raw SQL schema definition and alterations
│   ├── 001_users.sql
│   ├── 002_tenants.sql
│   ├── ...
├── queries/            # Raw SQL queries annotated for sqlc
│   └── tenants.sql
└── db/                 # Auto-generated Go code from sqlc
    ├── db.go           # DO NOT EDIT
    ├── models.go       # DO NOT EDIT
    └── tenants.sql.go  # DO NOT EDIT
```

---

## Setup & Workflow

### 1. Requirements

Ensure you have the `sqlc` CLI tool installed. The pgx driver is already in `go.mod`.

```bash
# Install sqlc globally (it is a code generator, not imported in the project)
go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest
```

Ensure your `DATABASE_URL` is set in your environment (or use the local default in `internal/config/config.go`, which matches `deployments/docker-compose.yml`).

```bash
export DATABASE_URL="postgresql://user:pass@host/db?sslmode=require"
```

### 2. Schema Migrations

When you need to change the database structure (add a table, column, index):

1. **Create a new file** in `internal/database/migrations/` named with an incrementing 3-digit prefix (e.g., `005_feature.sql`).
2. **Write raw SQL** using `IF NOT EXISTS` or other idempotent patterns when possible to make the scripts safely re-runnable.
3. **Execute the migrations** using the built-in runner:

```bash
# Using the Makefile
make migrate

# Or directly
go run ./cmd/migrate/main.go
```

### 3. Modifying Queries (The sqlc Workflow)

When you need to read or write data:

1. **Locate or create a file** in `internal/database/queries/` (e.g., `feature.sql`).
2. **Write raw SQL** with a `sqlc` annotation that gives the generated function a name and defines its return pattern (`:one`, `:many`, or `:exec`):

```sql
-- name: GetUserByID :one
SELECT id, email FROM users WHERE id = $1;
```

3. **Generate the Go code**:

```bash
sqlc generate
```

4. **Call the generated function** via the `db.Queries` struct in the rest of your application (see how `TenantRegistry` wraps it in `internal/tenant/registry.go`).

---

## Configuration

`sqlc` behavior is governed by `sqlc.yaml` in the project root. It is already configured to output to `internal/database/db`, use the `pgx/v5` package, and emit JSON tags and proper pointers for nullable types. Do not change this unless adding a new engine.
