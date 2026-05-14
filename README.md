# Building a Multi-Tenant Redis-as-a-Service: Complete Implementation Guide

## Project Overview

You're building a SaaS platform where users get their own isolated Redis-like data store with usage tracking, metrics dashboards, and billing capabilities. This is a complete guide from zero to production deployment.

**What you'll build:**

- A Redis-compatible in-memory data store
- Multi-tenant architecture with complete isolation
- Real-time metrics and usage tracking
- Web dashboard for management
- Billing-ready infrastructure
- Production-grade deployment

---

## Project Structure

```
redis-saas/
├── cmd/
│   ├── server/              # Main Redis server
│   │   └── main.go
│   ├── api/                 # REST API server
│   │   └── main.go
│   └── cli/                 # CLI tool for management
│       └── main.go
├── internal/
│   ├── store/              # Core data store implementation
│   │   ├── store.go        # Main store logic
│   │   ├── value.go        # Value types (string, list, hash, set)
│   │   ├── expiry.go       # TTL and expiration logic
│   │   ├── persistence.go  # Snapshot save/load
│   │   └── commands.go     # Command implementations
│   ├── protocol/           # RESP protocol handling
│   │   ├── parser.go       # Parse RESP commands
│   │   ├── writer.go       # Write RESP responses
│   │   └── conn.go         # Connection handler
│   ├── tenant/             # Multi-tenancy logic
│   │   ├── manager.go      # Tenant lifecycle management
│   │   ├── isolation.go    # Resource isolation
│   │   ├── quota.go        # Quota enforcement
│   │   └── auth.go         # Authentication
│   ├── metrics/            # Metrics collection
│   │   ├── collector.go    # Collect operation metrics
│   │   ├── storage.go      # Persist metrics
│   │   ├── aggregator.go   # Time-based aggregation
│   │   └── exporter.go     # Prometheus exporter
│   ├── api/                # REST API handlers
│   │   ├── handlers/       # HTTP handlers
│   │   │   ├── auth.go
│   │   │   ├── tenants.go
│   │   │   ├── metrics.go
│   │   │   └── billing.go
│   │   ├── middleware/     # Auth, logging, CORS
│   │   │   ├── auth.go
│   │   │   ├── logging.go
│   │   │   └── ratelimit.go
│   │   └── routes.go       # Route definitions
│   ├── database/           # Database access layer
│   │   ├── postgres.go     # PostgreSQL connection
│   │   ├── migrations/     # SQL migrations
│   │   │   ├── 001_users.sql
│   │   │   ├── 002_tenants.sql
│   │   │   ├── 003_plans.sql
│   │   │   └── 004_metrics.sql
│   │   └── models/         # Data models
│   │       ├── user.go
│   │       ├── tenant.go
│   │       └── plan.go
│   ├── auth/               # Authentication logic
│   │   ├── jwt.go          # JWT token handling
│   │   ├── password.go     # Password hashing
│   │   └── apikey.go       # API key generation
│   ├── billing/            # Billing integration
│   │   ├── stripe.go       # Stripe integration
│   │   ├── usage.go        # Usage calculation
│   │   └── webhooks.go     # Payment webhooks
│   └── config/             # Configuration
│       └── config.go       # Load env vars, config
├── pkg/                    # Public packages (if needed)
│   └── client/             # Go client library
│       └── client.go
├── web/                    # Frontend dashboard
│   ├── src/
│   │   ├── components/     # React components
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Metrics.jsx
│   │   │   ├── TenantList.jsx
│   │   │   └── Settings.jsx
│   │   ├── api/            # API client
│   │   │   └── client.js
│   │   ├── pages/          # Page components
│   │   │   ├── Login.jsx
│   │   │   ├── Signup.jsx
│   │   │   └── Dashboard.jsx
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── deployments/
│   ├── docker/
│   │   ├── Dockerfile.server
│   │   ├── Dockerfile.api
│   │   └── Dockerfile.web
│   ├── kubernetes/         # K8s manifests (optional)
│   │   ├── deployment.yaml
│   │   └── service.yaml
│   └── docker-compose.yml  # Local development
├── scripts/
│   ├── setup.sh           # Initial setup
│   ├── migrate.sh         # Run migrations
│   └── backup.sh          # Backup script
├── docs/
│   ├── API.md             # API documentation
│   ├── REDIS_COMMANDS.md  # Supported Redis commands
│   └── DEPLOYMENT.md      # Deployment guide
├── tests/
│   ├── integration/       # Integration tests
│   └── e2e/              # End-to-end tests
├── go.mod
├── go.sum
├── Makefile
├── .env.example
└── README.md
```

---

## Phase 1: Foundation & Core Data Engine (Weeks 1-3)

### Step 1: Build the In-Memory Data Store

**What we'll do:**

1. Create the core `Store` struct that holds all data in memory
2. Implement thread-safe access using read-write locks
3. Build basic data structures: strings, lists, hashes, sets
4. Add TTL (time-to-live) support for automatic key expiration
5. Implement fundamental commands: GET, SET, DEL, EXISTS, EXPIRE, TTL

**Why this matters:**
This is the heart of your product. Everything else is just wrapping around this core functionality. We start here because you need to validate that your data structures work correctly under concurrent access before adding networking, authentication, or other complexity. Getting this right is critical—data corruption or race conditions here will haunt you forever.

**Detailed implementation:**

**File: `internal/store/value.go`**

```go
// Define value types
type ValueType int

const (
    TypeString ValueType = iota
    TypeList
    TypeHash
    TypeSet
)

type Value struct {
    Type      ValueType
    Data      interface{}  // actual data
    ExpiresAt *time.Time   // nil means no expiry
}
```

**File: `internal/store/store.go`**

```go
type Store struct {
    mu    sync.RWMutex
    data  map[string]*Value
    // We'll use a priority queue for efficient expiry checks
}

// Core operations:
// - Get(key) - retrieve value
// - Set(key, value, ttl) - store value with optional TTL
// - Del(key) - delete key
// - Exists(key) - check if key exists
// - Keys(pattern) - list keys matching pattern
```

**File: `internal/store/expiry.go`**

```go
// Background goroutine that:
// 1. Runs every 100ms
// 2. Checks expired keys
// 3. Deletes them from store
// Uses a heap data structure for O(log n) operations
```

**File: `internal/store/commands.go`**

```go
// Implement each command as a method:
// - ExecuteGet(key string) (string, error)
// - ExecuteSet(key, value string, ttl time.Duration) error
// - ExecuteDel(keys ...string) (int, error)
// - ExecuteLPush(key string, values ...string) error
// - ExecuteHSet(key, field, value string) error
// etc.
```

**Testing strategy:**

- Unit tests for each command
- Concurrent access tests (spawn 100 goroutines doing random operations)
- Benchmark tests to measure throughput
- Test expiry logic with various TTL values

**Key decisions:**

- **Thread-safety approach**: Use `sync.RWMutex` because reads are more common than writes. This allows multiple concurrent readers but exclusive writers.
- **Data structure**: Use native Go maps. They're fast and sufficient for MVP. Later optimization: custom hash table implementation.
- **Memory management**: Let Go's GC handle it initially. Profile later if needed.

**Success criteria:**

- All tests pass with `-race` flag enabled (no race conditions)
- Can handle 10,000 operations/second on a laptop
- Memory usage is predictable and doesn't leak

**Time estimate:** 1 week

---

### Step 2: Implement RESP Protocol Parser

**What we'll do:**

1. Create a TCP server that listens on port 6379 (Redis default)
2. Build a parser that understands RESP (Redis Serialization Protocol)
3. Parse incoming commands into structured data
4. Route parsed commands to the store implementation
5. Format responses back in RESP protocol
6. Handle connection lifecycle (connect, authenticate, disconnect)

**Why this matters:**
RESP is the industry-standard protocol that Redis uses. By implementing it, you automatically make your service compatible with ALL existing Redis clients—redis-cli, client libraries in Python, Node.js, Java, etc. Users don't need to learn new tools. This is massive for adoption.

**Detailed implementation:**

**File: `internal/protocol/parser.go`**

```go
// RESP has 5 data types:
// 1. Simple Strings: +OK\r\n
// 2. Errors: -Error message\r\n
// 3. Integers: :1000\r\n
// 4. Bulk Strings: $6\r\nfoobar\r\n
// 5. Arrays: *2\r\n$3\r\nGET\r\n$3\r\nkey\r\n

type Parser struct {
    reader *bufio.Reader
}

// Parse() reads from connection and returns Command struct
func (p *Parser) Parse() (*Command, error) {
    // Read first byte to determine type
    // Parse according to RESP spec
    // Return structured Command
}
```

**File: `internal/protocol/writer.go`**

```go
type Writer struct {
    writer *bufio.Writer
}

// Methods to write each RESP type:
// - WriteSimpleString(s string)
// - WriteError(e error)
// - WriteInteger(i int64)
// - WriteBulkString(s string)
// - WriteArray(items []interface{})
```

**File: `internal/protocol/conn.go`**

```go
type Connection struct {
    conn   net.Conn
    parser *Parser
    writer *Writer
    tenantID string  // set after AUTH
    store  *store.Store
}

// Handle connection lifecycle:
func (c *Connection) Handle() {
    defer c.conn.Close()

    for {
        cmd, err := c.parser.Parse()
        if err != nil {
            // Connection closed or error
            break
        }

        result, err := c.executeCommand(cmd)
        c.writer.Write(result, err)
    }
}
```

**File: `cmd/server/main.go`**

```go
func main() {
    listener, err := net.Listen("tcp", ":6379")
    if err != nil {
        log.Fatal(err)
    }

    for {
        conn, err := listener.Accept()
        if err != nil {
            log.Error(err)
            continue
        }

        go handleConnection(conn)
    }
}
```

**Testing strategy:**

- Test parser with all RESP data types
- Test with malformed input (should handle gracefully)
- Test with `redis-cli` to ensure compatibility
- Test concurrent connections (100+ simultaneous clients)

**Key decisions:**

- **Buffered I/O**: Use `bufio.Reader` and `bufio.Writer` for efficiency. Reduces syscalls dramatically.
- **Goroutines per connection**: Simple model, good for moderate concurrency. Alternative: I/O multiplexing with epoll (complex, premature optimization).
- **Error handling**: Return RESP errors to client rather than closing connection.

**Common pitfalls:**

- RESP uses `\r\n` (CRLF) as line terminators, not just `\n`
- Bulk strings can contain binary data, including `\r\n`
- Arrays can be nested (arrays of arrays)

**Success criteria:**

- `redis-cli` can connect and execute commands
- Can run `redis-benchmark` against your server
- All Redis client libraries can connect successfully

**Time estimate:** 1 week

---

### Step 3: Add Persistence Layer

**What we'll do:**

1. Implement snapshot-based persistence (save entire database to disk)
2. Create a binary format for fast serialization
3. Save snapshots on a schedule (every 5 minutes, configurable)
4. Save snapshots after N writes (dirty flag tracking)
5. Load snapshot on server startup
6. Handle corruption gracefully ( )

**Why this matters:**
Without persistence, users lose all data on restart. This is unacceptable for any serious use case. Snapshots are simpler than append-only logs (AOF) and sufficient for most use cases. You can add AOF later if needed.

**Detailed implementation:**

**File: `internal/store/persistence.go`**

```go
type Snapshot struct {
    Version   int
    Timestamp time.Time
    Data      map[string]*Value
    Checksum  uint32  // CRC32 for corruption detection
}

// Save current state to disk
func (s *Store) Save(path string) error {
    s.mu.RLock()
    defer s.mu.RUnlock()

    snapshot := Snapshot{
        Version: 1,
        Timestamp: time.Now(),
        Data: s.data,
    }

    // Serialize with encoding/gob
    // Write to temp file first
    // Calculate checksum
    // Atomic rename to final location
}

// Load snapshot from disk
func (s *Store) Load(path string) error {
    // Open file
    // Deserialize
    // Verify checksum
    // Load into memory
}
```

**File: `internal/store/snapshot_scheduler.go`**

```go
// Background routine that saves snapshots
func (s *Store) StartSnapshotScheduler(interval time.Duration) {
    ticker := time.NewTicker(interval)

    for range ticker.C {
        if s.dirtyKeys > 100 {  // only save if changes
            s.Save(s.snapshotPath)
            s.dirtyKeys = 0
        }
    }
}
```

**Storage format options:**

**Option 1: encoding/gob (easiest)**

- Pros: Built-in, handles complex types, fast enough
- Cons: Go-specific, opaque binary format
- Best for: MVP, single-language system

**Option 2: encoding/json (debuggable)**

- Pros: Human-readable, language-agnostic
- Cons: Slower, larger files, precision issues with numbers
- Best for: Development/debugging

**Option 3: Custom binary format (optimal)**

- Pros: Smallest files, fastest load/save
- Cons: More code, harder to debug
- Best for: Later optimization

**Recommendation**: Start with `gob`, switch to custom format if profiling shows it's a bottleneck.

**Snapshot strategy:**

```go
// Save every 5 minutes OR after 1000 writes, whichever comes first
// This balances:
// - Data loss risk (max 5 min of data)
// - I/O overhead (not too frequent)
// - Write performance (not blocking)
```

**Implementation details:**

1. **Write-ahead safety**: Write to temp file, then atomic rename
2. **Compression**: Use gzip to reduce file size (optional, benchmark first)
3. **Versioning**: Include version number for backward compatibility
4. **Corruption detection**: CRC32 checksum of entire file

**File locations:**

```
/var/lib/redis-saas/
├── snapshots/
│   ├── tenant_abc123/
│   │   ├── current.rdb      # Active snapshot
│   │   ├── current.rdb.tmp  # Being written
│   │   └── backup.rdb       # Previous snapshot
│   └── tenant_xyz789/
│       └── current.rdb
```

**Testing strategy:**

- Save and load various data types
- Test with large datasets (1M keys)
- Simulate crashes during save (corruption resistance)
- Benchmark save/load times
- Test with corrupted files (should fail gracefully)

**Key decisions:**

- **Snapshot location**: `/var/lib` on Linux, configurable via env var
- **Atomic writes**: Always write to `.tmp` file first, then rename
- **Backup retention**: Keep last 3 snapshots for disaster recovery

**Success criteria:**

- Data survives server restarts
- Save operation completes in <5 seconds for 100K keys
- Load operation completes in <10 seconds for 100K keys
- Corrupted snapshots are detected and rejected

**Time estimate:** 1 week

---

## Phase 2: Multi-Tenancy & Isolation (Weeks 4-5)

### Step 4: Design Tenant Isolation Architecture

**What we'll do:**

1. Create a `TenantManager` that maintains separate `Store` instances per tenant
2. Implement tenant lifecycle (create, suspend, delete)
3. Add resource tracking per tenant (memory, key count, connections)
4. Build tenant registry with metadata storage
5. Implement tenant lookup by API key
6. Add tenant-level configuration (quotas, features)

**Why this matters:**
Multi-tenancy is your business model. Each customer needs complete data isolation—they should never be able to access another tenant's data, even by accident or malicious intent. Poor isolation is a security nightmare and regulatory compliance disaster (GDPR, SOC2, etc.).

**Detailed implementation:**

**File: `internal/tenant/manager.go`**

```go
type TenantManager struct {
    mu      sync.RWMutex
    tenants map[string]*Tenant  // tenantID -> Tenant
    registry *TenantRegistry     // persistent storage
}

type Tenant struct {
    ID          string
    Store       *store.Store
    Quota       *Quota
    Stats       *Stats
    CreatedAt   time.Time
    Status      TenantStatus  // active, suspended, deleted
    Config      *TenantConfig
}

type Quota struct {
    MaxMemory      int64  // bytes
    MaxKeys        int64
    MaxConnections int
    MaxOpsPerSec   int
}

type Stats struct {
    CurrentMemory      int64
    CurrentKeys        int64
    CurrentConnections int32  // atomic
    TotalOps           int64  // atomic
}

// Core methods:
func (tm *TenantManager) GetTenant(id string) (*Tenant, error)
func (tm *TenantManager) CreateTenant(id string, quota *Quota) error
func (tm *TenantManager) DeleteTenant(id string) error
func (tm *TenantManager) ListTenants() []*Tenant
```

**File: `internal/tenant/registry.go`**

```go
// Persistent storage of tenant metadata in PostgreSQL
type TenantRegistry struct {
    db *sql.DB
}

// Load all tenant metadata on startup
func (r *TenantRegistry) LoadAll() (map[string]*Tenant, error)

// Persist tenant metadata changes
func (r *TenantRegistry) Save(tenant *Tenant) error
```

**File: `internal/database/migrations/002_tenants.sql`**

```sql
CREATE TABLE tenants (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    name VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    max_memory BIGINT NOT NULL,
    max_keys BIGINT NOT NULL,
    max_connections INT NOT NULL,
    max_ops_per_sec INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP
);

CREATE INDEX idx_tenants_user_id ON tenants(user_id);
CREATE INDEX idx_tenants_status ON tenants(status);
```

**Memory tracking strategy:**

```go
// Track memory usage in real-time
type MemoryTracker struct {
    current atomic.Int64
}

// On SET operation:
func (t *Tenant) Set(key, value string) error {
    oldSize := t.Store.GetKeySize(key)  // 0 if doesn't exist
    newSize := len(key) + len(value) + 16  // overhead

    delta := newSize - oldSize
    newTotal := t.Stats.CurrentMemory + delta

    if newTotal > t.Quota.MaxMemory {
        return ErrQuotaExceeded
    }

    t.Stats.CurrentMemory = newTotal
    return t.Store.Set(key, value)
}

// On DEL operation:
func (t *Tenant) Del(key string) error {
    size := t.Store.GetKeySize(key)
    t.Stats.CurrentMemory -= size
    return t.Store.Del(key)
}
```

**Lazy loading strategy:**

```go
// Don't load all tenant data into memory at startup
// Load on first access (lazy loading)
func (tm *TenantManager) GetTenant(id string) (*Tenant, error) {
    tm.mu.RLock()
    tenant, exists := tm.tenants[id]
    tm.mu.RUnlock()

    if exists {
        return tenant, nil
    }

    // Load from disk
    tm.mu.Lock()
    defer tm.mu.Unlock()

    // Double-check after acquiring write lock
    if tenant, exists := tm.tenants[id]; exists {
        return tenant, nil
    }

    tenant, err := tm.loadTenant(id)
    if err != nil {
        return nil, err
    }

    tm.tenants[id] = tenant
    return tenant, nil
}
```

**Tenant lifecycle management:**

```go
// Create new tenant
func (tm *TenantManager) CreateTenant(userID, name string, plan *Plan) (*Tenant, error) {
    tenant := &Tenant{
        ID: generateTenantID(),
        Store: store.New(),
        Quota: plan.Quota,
        Stats: &Stats{},
        Status: StatusActive,
    }

    // Save to database
    if err := tm.registry.Save(tenant); err != nil {
        return nil, err
    }

    // Add to in-memory map
    tm.mu.Lock()
    tm.tenants[tenant.ID] = tenant
    tm.mu.Unlock()

    return tenant, nil
}

// Suspend tenant (stop accepting requests)
func (tm *TenantManager) SuspendTenant(id string, reason string) error {
    tenant, err := tm.GetTenant(id)
    if err != nil {
        return err
    }

    tenant.Status = StatusSuspended
    tenant.SuspendReason = reason

    // Close all connections
    tenant.CloseAllConnections()

    return tm.registry.Save(tenant)
}

// Delete tenant (permanent)
func (tm *TenantManager) DeleteTenant(id string) error {
    tenant, err := tm.GetTenant(id)
    if err != nil {
        return err
    }

    // Mark as deleted in database
    tenant.Status = StatusDeleted
    tenant.DeletedAt = time.Now()
    tm.registry.Save(tenant)

    // Remove snapshot files
    os.RemoveAll(filepath.Join(snapshotDir, id))

    // Remove from memory
    tm.mu.Lock()
    delete(tm.tenants, id)
    tm.mu.Unlock()

    return nil
}
```

**Configuration per tenant:**

```go
type TenantConfig struct {
    EnabledCommands   []string  // whitelist of allowed commands
    PersistenceMode   string    // "snapshot", "aof", "none"
    SnapshotInterval  time.Duration
    MaxCommandSize    int       // max bytes per command
    EnableCompression bool
}
```

**Testing strategy:**

- Test complete isolation (tenant A cannot access tenant B's data)
- Test concurrent access to different tenants
- Load test with 1000+ tenants
- Test quota enforcement
- Test tenant suspension and deletion

**Key decisions:**

- **Separate Store instances**: Each tenant gets its own `Store`. No shared state means perfect isolation.
- **Lazy loading**: Don't load all tenants into memory at startup. Load on first access.
- **Atomic stats**: Use `atomic.Int64` for counters that update frequently to avoid lock contention.

**Success criteria:**

- 100% data isolation (zero cross-tenant access possible)
- Can create/delete tenants without affecting others
- Memory tracking accurate within 5%
- Can handle 10,000 tenants per server instance

**Time estimate:** 1.5 weeks

**Files to update — in order:**

1. `internal/database/migrations/002_tenants.sql` — verify & run the migration first
2. `internal/store/store.go` — add `GetKeySize()` helper
3. `internal/tenant/quota.go` — implement `Set`, `Del`, `CheckMemoryQuota` with quota enforcement
4. `internal/tenant/registry.go` — implement `NewTenantRegistry`, `LoadAll`, `Load`, `Save`
5. `internal/tenant/manager.go` — implement `NewTenantManager`, `GetTenant`, `CreateTenant`, `SuspendTenant`, `DeleteTenant`, `ListTenants`
6. `cmd/server/main.go` — wire up DB → `TenantRegistry` → `TenantManager` at boot

---

### Database Setup

**Packages used:**

| Package                                                   | Purpose                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [`github.com/jackc/pgx/v5`](https://github.com/jackc/pgx) | PostgreSQL driver & connection pool — faster and more featureful than `database/sql` |
| [`github.com/sqlc-dev/sqlc`](https://sqlc.dev)            | Generates type-safe Go code from raw SQL queries — no ORM, no reflection             |

**Install dependencies:**

```bash
# Add pgx/v5 to the project
go get github.com/jackc/pgx/v5

# Install the sqlc code generator (CLI tool, not a runtime dep)
go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest
```

**Project layout after setup:**

```
internal/database/
├── migrations/          # Raw .sql migration files (001_*, 002_*, ...)
├── queries/             # .sql files with named queries for sqlc
└── db/                  # Auto-generated Go code from sqlc (do not edit by hand)
```

**sqlc configuration** (`sqlc.yaml` at project root):

```yaml
version: "2"
sql:
  - engine: "postgresql"
    queries: "internal/database/queries/"
    schema: "internal/database/migrations/"
    gen:
      go:
        package: "db"
        out: "internal/database/db"
        sql_package: "pgx/v5"
        emit_json_tags: true
        emit_pointers_for_null_types: true
        emit_empty_slices: true
```

**Workflow for adding a new query:**

1. Write SQL in `internal/database/queries/<feature>.sql` with a `-- name: MyQuery :one/:many/:exec` annotation
2. Run `sqlc generate` at the project root
3. Import and call the generated function from `internal/database/db/`

**Connecting with pgx/v5:**

```go
import (
    "context"
    "github.com/jackc/pgx/v5/pgxpool"
)

func connectDB(ctx context.Context, dsn string) (*pgxpool.Pool, error) {
    pool, err := pgxpool.New(ctx, dsn)
    if err != nil {
        return nil, err
    }
    if err := pool.Ping(ctx); err != nil {
        return nil, err
    }
    return pool, nil
}
```

> **Note:** `pgxpool.Pool` is safe for concurrent use and manages connections automatically. Pass it to `NewTenantRegistry` at boot.

---

### Step 5: Implement Connection Authentication

**What we'll do:**

1. Generate unique API keys for each tenant
2. Build authentication middleware for Redis connections
3. Implement AUTH command (Redis standard)
4. Store API key -> tenant ID mappings in database
5. Add API key management (create, revoke, rotate)
6. Implement rate limiting per API key

**Why this matters:**
Without authentication, anyone who can connect to your server can access any data. API keys provide secure, revocable access credentials. They're also how you'll identify which tenant is making requests, which is essential for billing and quota enforcement.

**Detailed implementation:**

**File: `internal/auth/apikey.go`**

```go
type APIKey struct {
    Key       string    // the actual key (hashed in DB)
    TenantID  string
    Name      string    // user-friendly name
    Scopes    []string  // ["read", "write", "admin"]
    CreatedAt time.Time
    LastUsed  time.Time
    ExpiresAt *time.Time
    Revoked   bool
}

// Generate cryptographically secure API key
func GenerateAPIKey() string {
    // Format: rsk_live_<32 random bytes base64>
    // rsk = redis-saas-key
    // live = environment (live, test)

    b := make([]byte, 32)
    rand.Read(b)

    return fmt.Sprintf("rsk_live_%s",
        base64.RawURLEncoding.EncodeToString(b))
}

// Hash API key for storage (never store plaintext)
func HashAPIKey(key string) string {
    hash := sha256.Sum256([]byte(key))
    return base64.StdEncoding.EncodeToString(hash[:])
}
```

**File: `internal/database/migrations/003_api_keys.sql`**

```sql
CREATE TABLE api_keys (
    id VARCHAR(64) PRIMARY KEY,
    key_hash VARCHAR(128) NOT NULL UNIQUE,
    tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
    name VARCHAR(255) NOT NULL,
    scopes TEXT[],  -- array of scope strings
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMP,
    expires_at TIMESTAMP,
    revoked BOOL NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_api_keys_key_hash ON api_keys(key_hash);
CREATE INDEX idx_api_keys_tenant_id ON api_keys(tenant_id);
```

**File: `internal/tenant/auth.go`**

```go
type AuthService struct {
    db    *sql.DB
    cache *sync.Map  // in-memory cache for hot path
}

// Authenticate API key and return tenant ID
func (as *AuthService) Authenticate(apiKey string) (string, error) {
    // Check cache first (avoid DB hit)
    if tenantID, ok := as.cache.Load(apiKey); ok {
        return tenantID.(string), nil
    }

    // Query database
    hash := HashAPIKey(apiKey)

    var key APIKey
    err := as.db.QueryRow(`
        SELECT tenant_id, revoked, expires_at
        FROM api_keys
        WHERE key_hash = $1
    `, hash).Scan(&key.TenantID, &key.Revoked, &key.ExpiresAt)

    if err == sql.ErrNoRows {
        return "", ErrInvalidAPIKey
    }

    if key.Revoked {
        return "", ErrAPIKeyRevoked
    }

    if key.ExpiresAt != nil && time.Now().After(*key.ExpiresAt) {
        return "", ErrAPIKeyExpired
    }

    // Update last_used_at (async, non-blocking)
    go as.updateLastUsed(hash)

    // Cache for 5 minutes
    as.cache.Store(apiKey, key.TenantID)

    return key.TenantID, nil
}
```

**RESP AUTH command implementation:**

```go
// File: internal/protocol/conn.go

func (c *Connection) HandleCommand(cmd *Command) error {
    // Special case: AUTH must be first command
    if !c.authenticated && cmd.Name != "AUTH" {
        return c.WriteError("NOAUTH Authentication required")
    }

    switch cmd.Name {
    case "AUTH":
        return c.handleAuth(cmd)
    case "GET", "SET", "DEL":
        // Route to tenant's store
        return c.tenant.Execute(cmd)
    default:
        return c.WriteError("ERR unknown command")
    }
}

func (c *Connection) handleAuth(cmd *Command) error {
    if len(cmd.Args) != 1 {
        return c.WriteError("ERR wrong number of arguments for 'auth' command")
    }

    apiKey := cmd.Args[0]

    tenantID, err := c.authService.Authenticate(apiKey)
    if err != nil {
        return c.WriteError("ERR invalid credentials")
    }

    // Load tenant
    tenant, err := c.tenantManager.GetTenant(tenantID)
    if err != nil {
        return c.WriteError("ERR tenant not found")
    }

    if tenant.Status != StatusActive {
        return c.WriteError("ERR tenant suspended")
    }

    // Check connection limit
    if tenant.Stats.CurrentConnections >= tenant.Quota.MaxConnections {
        return c.WriteError("ERR connection limit exceeded")
    }

    // Success!
    c.authenticated = true
    c.tenant = tenant
    atomic.AddInt32(&tenant.Stats.CurrentConnections, 1)

    return c.WriteSimpleString("OK")
}
```

**API key management endpoints:**

```go
// File: internal/api/handlers/apikeys.go

// POST /api/tenants/:id/api-keys
func CreateAPIKey(w http.ResponseWriter, r *http.Request) {
    var req struct {
        Name   string   `json:"name"`
        Scopes []string `json:"scopes"`
    }

    json.NewDecoder(r.Body).Decode(&req)

    // Generate key
    key := auth.GenerateAPIKey()
    hash := auth.HashAPIKey(key)

    // Store in database
    // ... SQL INSERT ...

    // Return key to user (ONLY TIME they see it)
    json.NewEncoder(w).Encode(map[string]string{
        "api_key": key,
        "name": req.Name,
        "warning": "Store this key securely. You won't see it again.",
    })
}

// GET /api/tenants/:id/api-keys
func ListAPIKeys(w http.ResponseWriter, r *http.Request) {
    // Return list (without actual keys, just metadata)
}

// DELETE /api/tenants/:id/api-keys/:keyID
func RevokeAPIKey(w http.ResponseWriter, r *http.Request) {
    // Mark as revoked in database
    // Clear from cache
}
```

**Rate limiting per API key:**

```go
type RateLimiter struct {
    limits map[string]*rate.Limiter  // apiKey -> limiter
    mu     sync.RWMutex
}

func (rl *RateLimiter) Allow(apiKey string, rps int) bool {
    rl.mu.RLock()
    limiter, exists := rl.limits[apiKey]
    rl.mu.RUnlock()

    if !exists {
        rl.mu.Lock()
        limiter = rate.NewLimiter(rate.Limit(rps), rps*2)
        rl.limits[apiKey] = limiter
        rl.mu.Unlock()
    }

    return limiter.Allow()
}
```

**Security best practices:**

1. **Never store plaintext keys**: Always hash with SHA-256 before storing
2. **Use secure random generation**: `crypto/rand`, not `math/rand`
3. **Key format**: Prefix identifies key type (rsk*live*, rsk*test*)
4. **Rotation**: Allow users to rotate keys without downtime
5. **Audit logging**: Log all auth attempts (success and failure)

**Testing strategy:**

- Test authentication flow end-to-end
- Test with invalid/expired/revoked keys
- Test rate limiting
- Load test auth performance (should be <1ms per check)
- Test concurrent authentication attempts

**Success criteria:**

- Cannot access data without valid API key
- Auth check completes in <1ms (with cache)
- Revoked keys immediately stop working
- Rate limiting prevents abuse

**Time estimate:** 1 week

---

### Step 6: Add Resource Quotas and Limits

**What we'll do:**

1. Define quota types (memory, keys, connections, operations per second)
2. Implement real-time quota checking on every operation
3. Build graceful handling when limits are reached
4. Add quota monitoring and alerting
5. Create quota override system for support
6. Implement soft limits (warnings) vs hard limits (blocks)

**Why this matters:**
Without quotas, one tenant can consume all server resources and impact everyone else (noisy neighbor problem). Quotas also form the basis of your pricing tiers—Free plan gets X memory, Pro plan gets Y memory. Fair resource allocation is critical for a healthy multi-tenant system.

**Detailed implementation:**

**File: `internal/tenant/quota.go`**

```go
type Quota struct {
    // Storage limits
    MaxMemory int64  // bytes
    MaxKeys   int64  // number of keys

    // Performance limits
    MaxConnections int    // concurrent connections
    MaxOpsPerSec   int    // operations per second
    MaxBandwidth   int64  // bytes per second

    // Feature limits
    MaxKeySize     int  // bytes per key name
    MaxValueSize   int  // bytes per value
    EnabledCommands []string  // whitelist

    // Soft limits (send warning)
    SoftLimitMemory float64  // 0.8 = warn at 80%
    SoftLimitKeys   float64  // 0.8 = warn at 80%
}

type QuotaUsage struct {
    Memory       int64
    Keys         int64
    Connections  int32  // atomic
    OpsThisSecond int32  // atomic, resets every second

    // Tracking
    MemoryPercentage float64
    KeysPercentage   float64

    // Alerts
    LastMemoryAlert  time.Time
    LastKeysAlert    time.Time
}

func (q *Quota) Check(usage *QuotaUsage, operation Operation) error {
    switch operation.Type {
    case OpSet:
        // Check memory
        newMemory := usage.Memory + operation.MemoryDelta
        if newMemory > q.MaxMemory {
            return ErrMemoryQuotaExceeded
        }

        // Check keys (if new key)
        if operation.IsNewKey {
            if usage.Keys >= q.MaxKeys {
                return ErrKeyQuotaExceeded
            }
        }

        // Check value size
        if len(operation.Value) > q.MaxValueSize {
            return ErrValueTooLarge
        }

    case OpGet, OpDel:
        // Read operations - just check ops rate
    }

    // Check ops rate limit
    if atomic.LoadInt32(&usage.OpsThisSecond) >= int32(q.MaxOpsPerSec) {
        return ErrRateLimitExceeded
    }

    return nil
}
```

**Quota enforcement at operation level:**

```go
// File: internal/store/store.go

func (s *Store) Set(key, value string, ttl time.Duration) error {
    // Calculate operation impact
    oldSize := s.getKeySize(key)
    newSize := len(key) + len(value) + valueOverhead
    isNewKey := !s.exists(key)

    operation := Operation{
        Type: OpSet,
        MemoryDelta: newSize - oldSize,
        IsNewKey: isNewKey,
        Value: value,
    }

    // Check quota BEFORE making changes
    if err := s.tenant.Quota.Check(&s.tenant.Usage, operation); err != nil {
        s.recordQuotaViolation(err)
        return err
    }

    // Perform operation
    s.mu.Lock()
    defer s.mu.Unlock()

    s.data[key] = &Value{
        Type: TypeString,
        Data: value,
        ExpiresAt: calculateExpiry(ttl),
    }

    // Update usage stats
    atomic.AddInt64(&s.tenant.Usage.Memory, operation.MemoryDelta)
    if isNewKey {
        atomic.AddInt64(&s.tenant.Usage.Keys, 1)
    }
    atomic.AddInt32(&s.tenant.Usage.OpsThisSecond, 1)

    s.tenant.dirty = true
    return nil
}
```

**Rate limiting implementation:**

```go
// Reset ops counter every second
func (t *Tenant) StartRateLimitResetter() {
    ticker := time.NewTicker(1 * time.Second)

    for range ticker.C {
        atomic.StoreInt32(&t.Usage.OpsThisSecond, 0)
    }
}
```

**Soft limit monitoring:**

```go
func (t *Tenant) CheckSoftLimits() {
    usage := &t.Usage
    quota := &t.Quota

    // Memory soft limit
    memPct := float64(usage.Memory) / float64(quota.MaxMemory)
    if memPct >= quota.SoftLimitMemory {
        if time.Since(usage.LastMemoryAlert) > 1*time.Hour {
            t.sendAlert("memory", memPct)
            usage.LastMemoryAlert = time.Now()
        }
    }

    // Keys soft limit
    keysPct := float64(usage.Keys) / float64(quota.MaxKeys)
    if keysPct >= quota.SoftLimitKeys {
        if time.Since(usage.LastKeysAlert) > 1*time.Hour {
            t.sendAlert("keys", keysPct)
            usage.LastKeysAlert = time.Now()
        }
    }
}

func (t *Tenant) sendAlert(resource string, percentage float64) {
    // Send email to user
    // Post to webhook
    // Log to monitoring system
}
```

**Quota override for support:**

```go
// File: internal/api/handlers/admin.go

// POST /admin/tenants/:id/quota-override
func OverrideQuota(w http.ResponseWriter, r *http.Request) {
    // Verify admin authentication

    var override struct {
        MaxMemory  *int64  `json:"max_memory"`
        MaxKeys    *int64  `json:"max_keys"`
        Reason     string  `json:"reason"`
        ExpiresAt  *time.Time `json:"expires_at"`
    }

    json.NewDecoder(r.Body).Decode(&override)

    // Apply override
    tenant.Quota.MaxMemory = *override.MaxMemory

    // Log override for audit
    logQuotaOverride(tenantID, override.Reason, adminUser)

    // Set expiration if temporary
    if override.ExpiresAt != nil {
        scheduleQuotaReset(tenantID, *override.ExpiresAt)
    }
}
```

**Error messages for users:**

```go
var (
    ErrMemoryQuotaExceeded = &QuotaError{
        Code: "MEMORY_QUOTA_EXCEEDED",
        Message: "Memory limit reached. Upgrade your plan or delete data.",
        Action: "upgrade_or_delete",
    }

    ErrKeyQuotaExceeded = &QuotaError{
        Code: "KEY_QUOTA_EXCEEDED",
        Message: "Maximum number of keys reached. Delete keys or upgrade.",
        Action: "upgrade_or_delete",
    }

    ErrRateLimitExceeded = &QuotaError{
        Code: "RATE_LIMIT_EXCEEDED",
        Message: "Too many requests. Slow down or upgrade your plan.",
        Action: "slow_down_or_upgrade",
        RetryAfter: 1,  // seconds
    }
)
```

**Pricing tier examples:**

```go
var PricingPlans = map[string]*Quota{
    "free": {
        MaxMemory: 25 * MB,
        MaxKeys: 10000,
        MaxConnections: 5,
        MaxOpsPerSec: 100,
        MaxValueSize: 1 * MB,
    },
    "pro": {
        MaxMemory: 1 * GB,
        MaxKeys: 1000000,
        MaxConnections: 50,
        MaxOpsPerSec: 10000,
        MaxValueSize: 10 * MB,
    },
    "enterprise": {
        MaxMemory: 100 * GB,
        MaxKeys: 100000000,
        MaxConnections: 1000,
        MaxOpsPerSec: 1000000,
        MaxValueSize: 100 * MB,
    },
}
```

**Testing strategy:**

- Test each quota type individually
- Test combined quota pressure (hit multiple limits)
- Test soft limit alerts
- Test quota enforcement under high load
- Test override system
- Benchmark quota checking overhead (<100ns per check)

**Key decisions:**

- **Check before execute**: Validate quotas before making changes, not after
- **Atomic counters**: Use atomic operations for usage tracking (no locks)
- **Soft limits at 80%**: Give users warning before hard limit
- **Per-second rate limit**: Simple sliding window

**Success criteria:**

- Quotas prevent resource exhaustion
- Quota checks add <1% overhead to operations
- Users receive alerts before hitting hard limits
- Can temporarily override quotas for support cases

**Time estimate:** 1.5 weeks

---

## Phase 3: Metrics & Observability (Weeks 6-7)

### Step 7: Implement Metrics Collection System

**What we'll do:**

1. Instrument every operation to collect metrics
2. Track operation counts, latency, errors, storage
3. Implement sliding time windows (1min, 5min, 1hr, 1day)
4. Build in-memory metrics aggregation
5. Create metrics export system (Prometheus format)
6. Add custom business metrics (revenue-impacting events)

**Why this matters:**
"If you can't measure it, you can't improve it." Metrics are essential for: debugging issues, capacity planning, billing users accurately, understanding usage patterns, proving SLA compliance, and making data-driven product decisions. Without metrics, you're flying blind.

**Detailed implementation:**

**File: `internal/metrics/collector.go`**

```go
type MetricsCollector struct {
    tenantMetrics sync.Map  // tenantID -> *TenantMetrics
    // TODO: add a `business *BusinessMetrics` field here so business metrics
    //       (QuotaUpgrades, ChurnedTenants, etc.) are accessible from RecordQuotaUpgrade
    //       and other business-event helpers on MetricsCollector.
}

type TenantMetrics struct {
    // Operation counters
    TotalOps      atomic.Int64
    GetOps        atomic.Int64
    SetOps        atomic.Int64
    DelOps        atomic.Int64
    ErrorOps      atomic.Int64
    // TODO: add HitOps / MissOps counters to track cache hit/miss ratio separately

    // Latency tracking (histogram buckets)
    LatencyBuckets *LatencyHistogram

    // Storage metrics
    CurrentMemory  atomic.Int64
    CurrentKeys    atomic.Int64
    PeakMemory     atomic.Int64
    PeakKeys       atomic.Int64

    // Network metrics
    BytesIn        atomic.Int64
    BytesOut       atomic.Int64

    // Time windows
    LastMinute     *TimeWindow
    LastHour       *TimeWindow
    LastDay        *TimeWindow
    // TODO: add a LastFiveMin *TimeWindow for a 5-minute resolution window
    //       (mentioned in the "What we'll do" list above but missing here)

    // Business metrics
    QuotaViolations atomic.Int64
    ConnectionErrors atomic.Int64
}

// Record an operation
func (mc *MetricsCollector) RecordOperation(
    tenantID string,
    op OperationType,
    duration time.Duration,
    err error,
) {
    m := mc.getTenantMetrics(tenantID)
    // TODO: implement getTenantMetrics — it must use sync.Map.LoadOrStore to
    //       atomically initialise a new *TenantMetrics (with pre-allocated
    //       LatencyHistogram and all three TimeWindows) on first access.

    // Increment counters
    m.TotalOps.Add(1)

    switch op {
    case OpGet:
        m.GetOps.Add(1)
    case OpSet:
        m.SetOps.Add(1)
    case OpDel:
        m.DelOps.Add(1)
    // TODO: handle additional operation types (e.g. OpExpire, OpFlush)
    //       so they don't fall through silently and are reflected in TotalOps
    }

    if err != nil {
        m.ErrorOps.Add(1)
    }

    // Record latency
    m.LatencyBuckets.Observe(duration)

    // Update time windows
    m.LastMinute.Record(op, duration)
    m.LastHour.Record(op, duration)
    m.LastDay.Record(op, duration)
    // TODO: also record into m.LastFiveMin once that field is added above
}
```

**Latency histogram implementation:**

```go
type LatencyHistogram struct {
    buckets []atomic.Int64  // [<1ms, <5ms, <10ms, <50ms, <100ms, <500ms, <1s, >1s]
    sum     atomic.Int64     // total microseconds
    count   atomic.Int64     // total observations
}

var latencyBucketBounds = []time.Duration{
    1 * time.Millisecond,
    5 * time.Millisecond,
    10 * time.Millisecond,
    50 * time.Millisecond,
    100 * time.Millisecond,
    500 * time.Millisecond,
    1 * time.Second,
}

func (h *LatencyHistogram) Observe(duration time.Duration) {
    micros := duration.Microseconds()

    // Update sum and count for calculating average
    h.sum.Add(micros)
    h.count.Add(1)

    // Find appropriate bucket
    for i, bound := range latencyBucketBounds {
        if duration <= bound {
            h.buckets[i].Add(1)
            return
        }
    }

    // Exceeded all bounds
    h.buckets[len(h.buckets)-1].Add(1)
}

func (h *LatencyHistogram) Percentile(p float64) time.Duration {
    // Calculate Pth percentile from histogram
    total := h.count.Load()
    // TODO: guard against division-by-zero / zero-count case — when total == 0
    //       return 0 immediately instead of running the loop with target = 0,
    //       which would incorrectly return the first bucket bound.
    target := int64(float64(total) * p)

    cumulative := int64(0)
    for i, bucket := range h.buckets {
        cumulative += bucket.Load()
        if cumulative >= target {
            return latencyBucketBounds[i]
        }
    }

    return latencyBucketBounds[len(latencyBucketBounds)-1]
    // TODO: consider returning h.sum / h.count (actual average) as a fallback
    //       when all observations exceeded the largest bucket bound, instead of
    //       always clamping to the last bound (1s).
}
```

**Time window implementation:**

```go
type TimeWindow struct {
    window   time.Duration
    buckets  []Bucket
    current  int
    mu       sync.RWMutex
}

type Bucket struct {
    timestamp time.Time
    ops       int64
    errors    int64
    latencySum int64
}

func NewTimeWindow(window time.Duration, resolution time.Duration) *TimeWindow {
    numBuckets := int(window / resolution)
    // TODO: validate that resolution > 0 and window >= resolution to prevent
    //       a zero-bucket slice or a divide-by-zero panic.
    return &TimeWindow{
        window: window,
        buckets: make([]Bucket, numBuckets),
        // TODO: set current = 0 explicitly and initialise buckets[0].timestamp
        //       to time.Now() so the first rotation check is correct.
    }
}

func (tw *TimeWindow) Record(op OperationType, duration time.Duration) {
    tw.mu.Lock()
    defer tw.mu.Unlock()

    now := time.Now()
    bucket := &tw.buckets[tw.current]

    // Rotate bucket if necessary
    if now.Sub(bucket.timestamp) > tw.window/time.Duration(len(tw.buckets)) {
        tw.current = (tw.current + 1) % len(tw.buckets)
        bucket = &tw.buckets[tw.current]
        bucket.timestamp = now
        bucket.ops = 0
        bucket.errors = 0
        bucket.latencySum = 0
        // TODO: multiple buckets may have expired if the server was idle for a
        //       long time. Rotate and zero-out ALL stale buckets, not just one,
        //       to avoid serving stale data from old windows.
    }

    bucket.ops++
    bucket.latencySum += duration.Microseconds()
    // TODO: increment bucket.errors when the operation carried an error;
    //       currently errors are never written into the time window, making
    //       WindowStats.ErrorRate always 0.
}

func (tw *TimeWindow) Stats() WindowStats {
    tw.mu.RLock()
    defer tw.mu.RUnlock()

    var stats WindowStats
    cutoff := time.Now().Add(-tw.window)

    for _, bucket := range tw.buckets {
        if bucket.timestamp.After(cutoff) {
            stats.TotalOps += bucket.ops
            stats.TotalErrors += bucket.errors
            stats.TotalLatency += bucket.latencySum
        }
    }

    if stats.TotalOps > 0 {
        stats.AvgLatency = time.Duration(stats.TotalLatency / stats.TotalOps)
        stats.ErrorRate = float64(stats.TotalErrors) / float64(stats.TotalOps)
    }

    return stats
}
```

**Instrumenting operations:**

```go
// File: internal/store/store.go

func (s *Store) Get(key string) (string, error) {
    start := time.Now()

    s.mu.RLock()
    value, exists := s.data[key]
    s.mu.RUnlock()

    duration := time.Since(start)

    var err error
    if !exists {
        err = ErrKeyNotFound
    }

    // Record metrics
    s.metrics.RecordOperation(
        s.tenantID,
        OpGet,
        duration,
        err,
    )
    // TODO: update CurrentMemory and CurrentKeys on every Set/Del so the
    //       gauge stays accurate — right now only ops/latency are tracked here
    //       but the storage-gauge fields on TenantMetrics are never updated.

    if !exists {
        return "", err
    }

    // TODO: check whether value has expired (TTL) before returning it;
    //       expired keys should count as a miss and trigger lazy deletion.
    return value.Data.(string), nil
    // TODO: replace the unsafe type assertion value.Data.(string) with a
    //       proper type switch or a dedicated Value.String() getter to
    //       avoid panics when a non-string value type is stored.
}
```

**Prometheus metrics exporter:**

```go
// File: internal/metrics/exporter.go

type PrometheusExporter struct {
    collector *MetricsCollector
}

func (pe *PrometheusExporter) ServeHTTP(w http.ResponseWriter, r *http.Request) {
    w.Header().Set("Content-Type", "text/plain; version=0.0.4")
    // TODO: add a # HELP and # TYPE comment line before each metric family
    //       so Prometheus can distinguish counters from gauges and histograms.
    //       Without these, the Prometheus parser will log warnings and some
    //       clients will reject the output.

    pe.collector.tenantMetrics.Range(func(key, value interface{}) bool {
        tenantID := key.(string)
        metrics := value.(*TenantMetrics)

        // Operation counters
        fmt.Fprintf(w, "redis_operations_total{tenant=\"%s\",operation=\"get\"} %d\n",
            tenantID, metrics.GetOps.Load())
        fmt.Fprintf(w, "redis_operations_total{tenant=\"%s\",operation=\"set\"} %d\n",
            tenantID, metrics.SetOps.Load())
        fmt.Fprintf(w, "redis_operations_total{tenant=\"%s\",operation=\"del\"} %d\n",
            tenantID, metrics.DelOps.Load())
        // TODO: also export error_ops and the cache hit/miss counters once
        //       those fields are added to TenantMetrics.

        // Latency histogram
        for i, bound := range latencyBucketBounds {
            fmt.Fprintf(w, "redis_latency_bucket{tenant=\"%s\",le=\"%d\"} %d\n",
                tenantID, bound.Milliseconds(), metrics.LatencyBuckets.buckets[i].Load())
        }
        // TODO: emit the required _sum and _count lines so this is a valid
        //       Prometheus histogram — without them Prometheus cannot compute
        //       quantiles from the bucket data.

        // Memory usage
        fmt.Fprintf(w, "redis_memory_bytes{tenant=\"%s\"} %d\n",
            tenantID, metrics.CurrentMemory.Load())

        // Keys count
        fmt.Fprintf(w, "redis_keys_total{tenant=\"%s\"} %d\n",
            tenantID, metrics.CurrentKeys.Load())

        return true
    })
    // TODO: add a scrape-duration metric at the end so Prometheus can detect
    //       slow or hanging /metrics responses.
}
```

**Custom business metrics:**

```go
// Track revenue-impacting events
type BusinessMetrics struct {
    QuotaUpgrades     atomic.Int64  // user hit limit and upgraded
    QuotaDowngrades   atomic.Int64  // user downgraded
    NewTenants        atomic.Int64
    ChurnedTenants    atomic.Int64
    APIKeyRotations   atomic.Int64
    SnapshotRestores  atomic.Int64
}

func (mc *MetricsCollector) RecordQuotaUpgrade(tenantID, oldPlan, newPlan string) {
    mc.business.QuotaUpgrades.Add(1)
    // TODO: mc.business is not declared on MetricsCollector — wire BusinessMetrics
    //       into MetricsCollector (either embed it or add a field) before calling
    //       mc.business.QuotaUpgrades.Add(1).

    // Log to analytics
    // TODO: mc.analytics is also undeclared — define an Analytics interface
    //       (with a Track method) on MetricsCollector and inject it at construction
    //       time so this call compiles and is testable.
    mc.analytics.Track(tenantID, "quota_upgrade", map[string]interface{}{
        "old_plan": oldPlan,
        "new_plan": newPlan,
        "timestamp": time.Now(),
    })
    // TODO: also add symmetric helpers: RecordQuotaDowngrade, RecordNewTenant,
    //       RecordChurnedTenant, RecordAPIKeyRotation, RecordSnapshotRestore
    //       to keep the BusinessMetrics counters useful.
}
```

**Metrics dashboard in terminal:**

```go
// File: cmd/cli/metrics.go

func ShowMetrics(tenantID string) {
    metrics := metricsClient.Get(tenantID)

    // Print pretty table
    table := tablewriter.NewWriter(os.Stdout)
    table.SetHeader([]string{"Metric", "1 min", "1 hour", "24 hours"})

    table.Append([]string{
        "Operations",
        formatNumber(metrics.LastMinute.TotalOps),
        formatNumber(metrics.LastHour.TotalOps),
        formatNumber(metrics.LastDay.TotalOps),
    })

    table.Append([]string{
        "Avg Latency",
        metrics.LastMinute.AvgLatency.String(),
        metrics.LastHour.AvgLatency.String(),
        metrics.LastDay.AvgLatency.String(),
    })

    table.Append([]string{
        "Error Rate",
        formatPercent(metrics.LastMinute.ErrorRate),
        formatPercent(metrics.LastHour.ErrorRate),
        formatPercent(metrics.LastDay.ErrorRate),
    })

    table.Render()
}
```

**Testing strategy:**

- Verify metrics accuracy (known workload produces expected numbers)
- Test metrics under high load (millions of ops)
- Test time window rotation
- Verify Prometheus format is valid
- Load test metrics collection overhead

**Key decisions:**

- **Atomic counters**: Zero-copy, lock-free increments
- **Histogram over raw data**: Can't store every latency value, histogram is space-efficient
- **Multiple time windows**: Users want both real-time and historical views
- **In-memory first**: Aggregate in memory, flush to DB periodically

**Success criteria:**

- Metrics collection adds <5% overhead
- Can track 1M ops/sec per tenant
- Prometheus scraping works reliably
- Historical data available for 90 days

**Time estimate:** 1 week

---

### Step 8: Persist Metrics to PostgreSQL

**What we'll do:**

1. Design time-series tables for metrics storage
2. Implement periodic flushing from in-memory collectors to PostgreSQL
3. Build aggregation queries for dashboard consumption
4. Add data retention policies (auto-delete metrics older than 90 days)
5. Create indexes optimized for time-range queries

**Why this matters:**
In-memory metrics disappear on restart. Persisting them lets you build historical dashboards, generate billing reports, debug past incidents, and prove SLA compliance. Time-series data also drives product decisions—which features are used, which tenants are growing, which are churning.

**Detailed implementation:**

**File: `internal/database/migrations/004_metrics.sql`**

```sql
CREATE TABLE IF NOT EXISTS metrics_snapshots (
    id            BIGSERIAL PRIMARY KEY,
    tenant_id     VARCHAR(64) NOT NULL REFERENCES tenants(id),
    captured_at   TIMESTAMP  NOT NULL DEFAULT NOW(),

    -- Operation counters (cumulative since tenant creation)
    total_ops     BIGINT NOT NULL DEFAULT 0,
    get_ops       BIGINT NOT NULL DEFAULT 0,
    set_ops       BIGINT NOT NULL DEFAULT 0,
    del_ops       BIGINT NOT NULL DEFAULT 0,
    error_ops     BIGINT NOT NULL DEFAULT 0,

    -- Point-in-time gauges
    current_memory BIGINT NOT NULL DEFAULT 0,
    current_keys   BIGINT NOT NULL DEFAULT 0,
    connections    INT    NOT NULL DEFAULT 0,

    -- Latency percentiles (microseconds)
    p50_latency   INT NOT NULL DEFAULT 0,
    p95_latency   INT NOT NULL DEFAULT 0,
    p99_latency   INT NOT NULL DEFAULT 0,

    -- Network
    bytes_in      BIGINT NOT NULL DEFAULT 0,
    bytes_out     BIGINT NOT NULL DEFAULT 0
);

-- Queries almost always filter by tenant + time range
CREATE INDEX IF NOT EXISTS idx_metrics_tenant_time
    ON metrics_snapshots(tenant_id, captured_at DESC);

-- Retention: automatically drop rows older than 90 days
-- Run via pg_cron or a scheduled job
-- DELETE FROM metrics_snapshots WHERE captured_at < NOW() - INTERVAL '90 days';
```

**File: `internal/metrics/storage.go`**

```go
package metrics

import (
    "context"
    "time"

    "github.com/jackc/pgx/v5/pgxpool"
)

type MetricsStorage struct {
    pool     *pgxpool.Pool
    interval time.Duration
}

func NewMetricsStorage(pool *pgxpool.Pool, interval time.Duration) *MetricsStorage {
    return &MetricsStorage{pool: pool, interval: interval}
}

// FlushLoop runs in a goroutine, periodically persisting in-memory metrics.
func (ms *MetricsStorage) FlushLoop(ctx context.Context, collector *MetricsCollector) {
    ticker := time.NewTicker(ms.interval)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            // Final flush before shutdown
            ms.flush(context.Background(), collector)
            return
        case <-ticker.C:
            ms.flush(ctx, collector)
        }
    }
}

func (ms *MetricsStorage) flush(ctx context.Context, collector *MetricsCollector) {
    // TODO: collect all rows first and perform a single batch INSERT (e.g. via
    //       pgx CopyFrom or a multi-row VALUES clause) instead of one Exec per
    //       tenant — N individual round-trips will not scale to 10K+ tenants.
    collector.tenantMetrics.Range(func(key, value interface{}) bool {
        tenantID := key.(string)
        m := value.(*TenantMetrics)

        _, _ = ms.pool.Exec(ctx, `
            INSERT INTO metrics_snapshots
                (tenant_id, total_ops, get_ops, set_ops, del_ops, error_ops,
                 current_memory, current_keys, connections,
                 p50_latency, p95_latency, p99_latency,
                 bytes_in, bytes_out)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
            tenantID,
            m.TotalOps.Load(), m.GetOps.Load(), m.SetOps.Load(),
            m.DelOps.Load(), m.ErrorOps.Load(),
            m.CurrentMemory.Load(), m.CurrentKeys.Load(), 0, // TODO: replace hardcoded 0 for connections with the real active-connection count from TenantMetrics
            m.LatencyBuckets.Percentile(0.50).Microseconds(),
            m.LatencyBuckets.Percentile(0.95).Microseconds(),
            m.LatencyBuckets.Percentile(0.99).Microseconds(),
            m.BytesIn.Load(), m.BytesOut.Load(),
        )
        // TODO: don't discard the error with `_, _` — log it or push it to a
        //       dead-letter queue so failed flushes are visible in alerting.
        return true
    })
    // TODO: after flushing, trigger the retention-cleanup query
    //       (DELETE ... WHERE captured_at < NOW() - INTERVAL '90 days')
    //       either here or in a separate scheduled goroutine wired into FlushLoop.
}
```

**Aggregation queries for dashboards:**

```go
// File: internal/metrics/aggregator.go

// HourlySummary returns one row per hour for a tenant.
func (ms *MetricsStorage) HourlySummary(
    ctx context.Context, tenantID string, from, to time.Time,
) ([]HourlyRow, error) {
    rows, err := ms.pool.Query(ctx, `
        SELECT
            date_trunc('hour', captured_at) AS hour,
            MAX(total_ops) - MIN(total_ops) AS ops_delta,
            AVG(p95_latency)                AS avg_p95,
            MAX(current_memory)             AS peak_memory,
            MAX(current_keys)               AS peak_keys
        FROM metrics_snapshots
        WHERE tenant_id = $1
          AND captured_at BETWEEN $2 AND $3
        GROUP BY hour
        ORDER BY hour`, tenantID, from, to)
    if err != nil {
        return nil, err
    }
    defer rows.Close()

    var result []HourlyRow
    for rows.Next() {
        var r HourlyRow
        // TODO: handle the error returned by rows.Scan — a scan failure
        //       silently produces a zero-value HourlyRow in the result set,
        //       which is misleading and hard to debug.
        rows.Scan(&r.Hour, &r.OpsDelta, &r.AvgP95, &r.PeakMemory, &r.PeakKeys)
        result = append(result, r)
    }
    // TODO: check rows.Err() after the loop to surface any error that occurred
    //       during iteration — omitting this is a common pgx gotcha.
    return result, nil
    // TODO: add a DailySummary / WeeklySummary variant of this query so the
    //       dashboard can render different zoom levels without resampling hourly rows.
}
```

**Testing strategy:**

- Verify flush writes correct values to the database
- Test aggregation queries with known data
- Test retention cleanup removes old rows
- Benchmark flush under 10K+ tenants
- Test graceful shutdown flushes remaining data

**Success criteria:**

- Metrics survive server restarts
- Dashboard queries return in <100ms for 90-day ranges
- Flush adds <1% overhead to normal operations
- Retention keeps table size manageable

**Time estimate:** 1 week

---

## Phase 4: REST API & Web Layer (Weeks 8-11)

### Step 9: Build the REST API Server

**What we'll do:**

1. Set up an HTTP server using Go's `net/http` and a lightweight router
2. Define RESTful endpoints for tenant CRUD, metrics, and admin operations
3. Wire handlers to the `TenantManager` and `MetricsCollector`
4. Implement proper JSON request/response handling
5. Add health check and readiness endpoints
6. Implement graceful shutdown with connection draining

**Why this matters:**
The REST API is the control plane for your SaaS. Users manage tenants, view metrics, and configure settings through this API. The web dashboard and CLI tool depend on it. A well-designed API also enables third-party integrations and automation.

**Detailed implementation:**

**File: `internal/api/routes.go`**

```go
package api

import (
    "net/http"

    "ByteJar/internal/api/handlers"
    "ByteJar/internal/api/middleware"
    "ByteJar/internal/metrics"
    "ByteJar/internal/tenant"
)

type Server struct {
    mux     *http.ServeMux
    manager *tenant.TenantManager
    metrics *metrics.MetricsCollector
}

func NewServer(
    manager *tenant.TenantManager,
    mc *metrics.MetricsCollector,
) *Server {
    s := &Server{
        mux:     http.NewServeMux(),
        manager: manager,
        metrics: mc,
    }
    s.registerRoutes()
    return s
}

func (s *Server) registerRoutes() {
    // Health
    s.mux.HandleFunc("GET /healthz",  handlers.HealthCheck)
    s.mux.HandleFunc("GET /readyz",   handlers.ReadinessCheck)

    // Auth
    s.mux.HandleFunc("POST /api/v1/auth/signup",  handlers.Signup)
    s.mux.HandleFunc("POST /api/v1/auth/login",   handlers.Login)
    s.mux.HandleFunc("POST /api/v1/auth/refresh",  handlers.RefreshToken)

    // Tenants (protected)
    s.mux.Handle("POST   /api/v1/tenants",
        middleware.Auth(http.HandlerFunc(handlers.CreateTenant)))
    s.mux.Handle("GET    /api/v1/tenants",
        middleware.Auth(http.HandlerFunc(handlers.ListTenants)))
    s.mux.Handle("GET    /api/v1/tenants/{id}",
        middleware.Auth(http.HandlerFunc(handlers.GetTenant)))
    s.mux.Handle("DELETE /api/v1/tenants/{id}",
        middleware.Auth(http.HandlerFunc(handlers.DeleteTenant)))

    // API Keys
    s.mux.Handle("POST   /api/v1/tenants/{id}/api-keys",
        middleware.Auth(http.HandlerFunc(handlers.CreateAPIKey)))
    s.mux.Handle("GET    /api/v1/tenants/{id}/api-keys",
        middleware.Auth(http.HandlerFunc(handlers.ListAPIKeys)))
    s.mux.Handle("DELETE /api/v1/tenants/{id}/api-keys/{keyID}",
        middleware.Auth(http.HandlerFunc(handlers.RevokeAPIKey)))

    // Metrics
    s.mux.Handle("GET /api/v1/tenants/{id}/metrics",
        middleware.Auth(http.HandlerFunc(handlers.GetMetrics)))
    s.mux.Handle("GET /api/v1/tenants/{id}/metrics/history",
        middleware.Auth(http.HandlerFunc(handlers.GetMetricsHistory)))

    // Prometheus scrape endpoint (no auth — use network policy)
    s.mux.HandleFunc("GET /metrics", handlers.PrometheusMetrics)
}

func (s *Server) Handler() http.Handler {
    return middleware.Chain(
        s.mux,
        middleware.RequestID,
        middleware.Logger,
        middleware.Recovery,
        middleware.CORS,
        middleware.RateLimit,
    )
}
```

**File: `cmd/api/main.go` (updated)**

```go
func main() {
    cfg := config.Load()
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()

    pool, _ := database.Connect(ctx, cfg.DatabaseURL)
    defer pool.Close()

    registry := tenant.NewTenantRegistry(pool)
    manager  := tenant.NewTenantManager(registry)
    mc       := metrics.NewMetricsCollector()

    apiServer := api.NewServer(manager, mc)

    srv := &http.Server{
        Addr:         cfg.APIAddr,
        Handler:      apiServer.Handler(),
        ReadTimeout:  15 * time.Second,
        WriteTimeout: 15 * time.Second,
        IdleTimeout:  60 * time.Second,
    }

    // Graceful shutdown
    go func() {
        quit := make(chan os.Signal, 1)
        signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
        <-quit
        shutdownCtx, shutdownCancel := context.WithTimeout(
            context.Background(), 30*time.Second)
        defer shutdownCancel()
        srv.Shutdown(shutdownCtx)
        cancel()
    }()

    log.Printf("API server listening on %s", cfg.APIAddr)
    srv.ListenAndServe()
}
```

**Handler implementation pattern:**

```go
// File: internal/api/handlers/tenants.go

func CreateTenant(w http.ResponseWriter, r *http.Request) {
    var req struct {
        Name string `json:"name"`
        Plan string `json:"plan"`
    }
    if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
        writeJSON(w, http.StatusBadRequest, Error{Message: "invalid body"})
        return
    }

    userID := middleware.UserIDFromContext(r.Context())

    tenant, err := manager.CreateTenant(userID, req.Name, plans[req.Plan])
    if err != nil {
        writeJSON(w, http.StatusInternalServerError, Error{Message: err.Error()})
        return
    }

    writeJSON(w, http.StatusCreated, tenant)
}

func writeJSON(w http.ResponseWriter, status int, data interface{}) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(status)
    json.NewEncoder(w).Encode(data)
}
```

**Testing strategy:**

- Integration tests for every endpoint using `httptest`
- Test request validation and error responses
- Test auth-protected routes reject unauthenticated requests
- Load test with `hey` or `wrk` (target: 5K req/s per instance)

**Success criteria:**

- All endpoints return correct status codes and JSON
- Graceful shutdown drains in-flight requests
- API responds in <50ms for tenant CRUD operations
- Prometheus endpoint is scrapable

**Time estimate:** 1.5 weeks

---

### Step 10: Implement API Middleware Stack

**What we'll do:**

1. Build request ID middleware for distributed tracing
2. Implement structured request/response logging
3. Add CORS handling for web dashboard
4. Create panic recovery middleware
5. Build per-user rate limiting middleware
6. Implement JWT validation middleware

**Why this matters:**
Middleware provides cross-cutting concerns without polluting handler logic. Logging gives you observability, rate limiting protects your API, CORS enables your frontend, and recovery prevents one bad request from crashing the entire server.

**Detailed implementation:**

**File: `internal/api/middleware/logging.go`**

```go
package middleware

import (
    "log"
    "net/http"
    "time"

    "github.com/google/uuid"
)

type contextKey string

const RequestIDKey contextKey = "request_id"

func RequestID(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        id := uuid.New().String()
        ctx := context.WithValue(r.Context(), RequestIDKey, id)
        w.Header().Set("X-Request-ID", id)
        next.ServeHTTP(w, r.WithContext(ctx))
    })
}

func Logger(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        start := time.Now()
        ww := &responseWriter{ResponseWriter: w, statusCode: 200}

        next.ServeHTTP(ww, r)

        log.Printf("[%s] %s %s %d %s",
            r.Context().Value(RequestIDKey),
            r.Method,
            r.URL.Path,
            ww.statusCode,
            time.Since(start),
        )
    })
}

func Recovery(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        defer func() {
            if err := recover(); err != nil {
                log.Printf("PANIC: %v", err)
                http.Error(w, "Internal Server Error", 500)
            }
        }()
        next.ServeHTTP(w, r)
    })
}

// Chain applies middlewares in order (outermost first).
func Chain(h http.Handler, middlewares ...func(http.Handler) http.Handler) http.Handler {
    for i := len(middlewares) - 1; i >= 0; i-- {
        h = middlewares[i](h)
    }
    return h
}
```

**File: `internal/api/middleware/ratelimit.go`**

```go
package middleware

import (
    "net/http"
    "sync"
    "time"

    "golang.org/x/time/rate"
)

type visitor struct {
    limiter  *rate.Limiter
    lastSeen time.Time
}

var (
    visitors = make(map[string]*visitor)
    vmu      sync.Mutex
)

func getVisitor(ip string) *rate.Limiter {
    vmu.Lock()
    defer vmu.Unlock()

    v, exists := visitors[ip]
    if !exists {
        limiter := rate.NewLimiter(rate.Limit(100), 200) // 100 req/s, burst 200
        visitors[ip] = &visitor{limiter: limiter, lastSeen: time.Now()}
        return limiter
    }

    v.lastSeen = time.Now()
    return v.limiter
}

func RateLimit(next http.Handler) http.Handler {
    // Cleanup goroutine — evict stale entries every 3 minutes
    go func() {
        for range time.Tick(3 * time.Minute) {
            vmu.Lock()
            for ip, v := range visitors {
                if time.Since(v.lastSeen) > 5*time.Minute {
                    delete(visitors, ip)
                }
            }
            vmu.Unlock()
        }
    }()

    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        limiter := getVisitor(r.RemoteAddr)
        if !limiter.Allow() {
            http.Error(w, "Too Many Requests", http.StatusTooManyRequests)
            return
        }
        next.ServeHTTP(w, r)
    })
}
```

**File: `internal/api/middleware/auth.go`**

```go
package middleware

import (
    "context"
    "net/http"
    "strings"

    "ByteJar/internal/auth"
)

const UserIDContextKey contextKey = "user_id"

func Auth(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        header := r.Header.Get("Authorization")
        if header == "" {
            http.Error(w, "missing authorization", http.StatusUnauthorized)
            return
        }

        token := strings.TrimPrefix(header, "Bearer ")
        claims, err := auth.VerifyJWT(token)
        if err != nil {
            http.Error(w, "invalid token", http.StatusUnauthorized)
            return
        }

        ctx := context.WithValue(r.Context(), UserIDContextKey, claims.UserID)
        next.ServeHTTP(w, r.WithContext(ctx))
    })
}

func UserIDFromContext(ctx context.Context) string {
    v, _ := ctx.Value(UserIDContextKey).(string)
    return v
}
```

**Testing strategy:**

- Test each middleware in isolation with `httptest`
- Test middleware chain ordering
- Test rate limiter with burst traffic
- Test auth middleware with valid/invalid/expired tokens

**Success criteria:**

- Every request gets a unique X-Request-ID header
- Rate limiter blocks excessive traffic without affecting normal users
- Auth middleware correctly rejects unauthenticated requests
- Panics are caught and returned as 500 errors

**Time estimate:** 1 week

---

### Step 11: Implement User Authentication Flows

**What we'll do:**

1. Build user signup with email/password (bcrypt hashing)
2. Implement login flow returning JWT access + refresh tokens
3. Add token refresh endpoint
4. Build password reset flow with email tokens
5. Add email verification (optional, recommended)
6. Implement account deletion with cascade cleanup

**Why this matters:**
Authentication is the gateway to your product. Users must be able to create accounts, log in securely, and manage their credentials. JWT tokens enable stateless authentication across your API and web dashboard. Getting auth wrong is a security disaster—data breaches, unauthorized access, and legal liability.

**Detailed implementation:**

**File: `internal/auth/password.go`**

```go
package auth

import (
    "golang.org/x/crypto/bcrypt"
)

const bcryptCost = 12

func HashPassword(password string) (string, error) {
    bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcryptCost)
    return string(bytes), err
}

func CheckPassword(password, hash string) bool {
    err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
    return err == nil
}
```

**File: `internal/auth/jwt.go`**

```go
package auth

import (
    "crypto/rand"
    "encoding/hex"
    "errors"
    "time"

    "github.com/golang-jwt/jwt/v5"
)

var jwtSecret = []byte(os.Getenv("JWT_SECRET"))

type Claims struct {
    UserID string `json:"user_id"`
    Email  string `json:"email"`
    jwt.RegisteredClaims
}

func IssueTokenPair(userID, email string) (access, refresh string, err error) {
    // Access token — short-lived (15 min)
    accessClaims := Claims{
        UserID: userID,
        Email:  email,
        RegisteredClaims: jwt.RegisteredClaims{
            ExpiresAt: jwt.NewNumericDate(time.Now().Add(15 * time.Minute)),
            IssuedAt:  jwt.NewNumericDate(time.Now()),
            Issuer:    "bytejar",
        },
    }
    accessToken := jwt.NewWithClaims(jwt.SigningMethodHS256, accessClaims)
    access, err = accessToken.SignedString(jwtSecret)
    if err != nil {
        return
    }

    // Refresh token — long-lived (7 days), opaque random string
    b := make([]byte, 32)
    rand.Read(b)
    refresh = hex.EncodeToString(b)
    return
}

func VerifyJWT(tokenString string) (*Claims, error) {
    token, err := jwt.ParseWithClaims(tokenString, &Claims{},
        func(t *jwt.Token) (interface{}, error) {
            return jwtSecret, nil
        })
    if err != nil {
        return nil, err
    }

    claims, ok := token.Claims.(*Claims)
    if !ok || !token.Valid {
        return nil, errors.New("invalid token")
    }
    return claims, nil
}
```

**File: `internal/api/handlers/auth.go`**

```go
package handlers

import (
    "encoding/json"
    "net/http"

    "ByteJar/internal/auth"
)

func Signup(w http.ResponseWriter, r *http.Request) {
    var req struct {
        Name     string `json:"name"`
        Email    string `json:"email"`
        Password string `json:"password"`
    }
    json.NewDecoder(r.Body).Decode(&req)

    // Validate input
    if len(req.Password) < 8 {
        writeJSON(w, 400, Error{Message: "password must be at least 8 characters"})
        return
    }

    hash, _ := auth.HashPassword(req.Password)

    // Insert into database
    userID := generateID("usr")
    // db.Exec("INSERT INTO users ...")

    // Issue tokens
    access, refresh, _ := auth.IssueTokenPair(userID, req.Email)

    writeJSON(w, 201, map[string]string{
        "user_id":       userID,
        "access_token":  access,
        "refresh_token": refresh,
    })
}

func Login(w http.ResponseWriter, r *http.Request) {
    var req struct {
        Email    string `json:"email"`
        Password string `json:"password"`
    }
    json.NewDecoder(r.Body).Decode(&req)

    // Look up user by email
    // user := db.QueryRow("SELECT id, password_hash FROM users WHERE email = $1", req.Email)

    // if !auth.CheckPassword(req.Password, user.PasswordHash) {
    //     writeJSON(w, 401, Error{Message: "invalid credentials"})
    //     return
    // }

    // access, refresh, _ := auth.IssueTokenPair(user.ID, req.Email)
    // writeJSON(w, 200, map[string]string{...})
}
```

**Testing strategy:**

- Test signup with valid and invalid inputs
- Test login with correct and incorrect passwords
- Test JWT token expiration and refresh flow
- Test password hashing produces unique outputs
- Security audit: SQL injection, timing attacks on password comparison

**Success criteria:**

- Passwords never stored in plaintext
- JWT tokens expire and can be refreshed
- Failed login doesn't reveal whether email exists
- Signup prevents duplicate emails

**Time estimate:** 1 week

---

### Step 12: Database Schema for Plans & Billing

**What we'll do:**

1. Create the plans table with pricing tiers and quota definitions
2. Add billing-related columns to the tenants table
3. Design the invoices and usage_records tables
4. Seed default plans (Free, Pro, Enterprise)
5. Build plan upgrade/downgrade logic

**Why this matters:**
Plans define your business model. Every tenant is associated with a plan that determines their quotas. The billing schema enables metered billing, tracks usage, and generates invoices. Getting this schema right upfront saves painful migrations later.

**Detailed implementation:**

**File: `internal/database/migrations/003_plans.sql`**

```sql
CREATE TABLE IF NOT EXISTS plans (
    id              VARCHAR(32) PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    description     TEXT,

    -- Pricing
    price_cents     INT NOT NULL DEFAULT 0,       -- monthly price in cents
    billing_period  VARCHAR(20) DEFAULT 'monthly', -- monthly, yearly

    -- Quotas (mirrored into tenant.Quota on assignment)
    max_memory      BIGINT NOT NULL,
    max_keys        BIGINT NOT NULL,
    max_connections  INT    NOT NULL,
    max_ops_per_sec  INT    NOT NULL,
    max_value_size   INT    NOT NULL DEFAULT 1048576, -- 1MB

    -- Feature flags
    persistence_enabled  BOOLEAN DEFAULT true,
    metrics_retention_days INT DEFAULT 7,

    -- Metadata
    is_public       BOOLEAN DEFAULT true,
    sort_order      INT DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Seed default plans
INSERT INTO plans (id, name, description, price_cents,
    max_memory, max_keys, max_connections, max_ops_per_sec)
VALUES
    ('free',       'Free',       'For hobby projects',      0,
        26214400, 10000, 5, 100),           -- 25MB
    ('pro',        'Pro',        'For production apps',    2900,
        1073741824, 1000000, 50, 10000),    -- 1GB
    ('enterprise', 'Enterprise', 'For large-scale apps', 9900,
        107374182400, 100000000, 1000, 1000000) -- 100GB
ON CONFLICT (id) DO NOTHING;

-- Usage tracking for metered billing
CREATE TABLE IF NOT EXISTS usage_records (
    id          BIGSERIAL PRIMARY KEY,
    tenant_id   VARCHAR(64) NOT NULL REFERENCES tenants(id),
    period_start TIMESTAMP NOT NULL,
    period_end   TIMESTAMP NOT NULL,
    total_ops   BIGINT NOT NULL DEFAULT 0,
    peak_memory BIGINT NOT NULL DEFAULT 0,
    peak_keys   BIGINT NOT NULL DEFAULT 0,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_tenant_period
    ON usage_records(tenant_id, period_start DESC);
```

**Plan lookup and enforcement:**

```go
// File: internal/database/db/plans.sql.go (generated by sqlc)

func (q *Queries) GetPlan(ctx context.Context, id string) (Plan, error) {
    row := q.db.QueryRow(ctx, `
        SELECT id, name, price_cents,
               max_memory, max_keys, max_connections, max_ops_per_sec,
               max_value_size, persistence_enabled, metrics_retention_days
        FROM plans WHERE id = $1`, id)

    var p Plan
    err := row.Scan(&p.ID, &p.Name, &p.PriceCents,
        &p.MaxMemory, &p.MaxKeys, &p.MaxConnections, &p.MaxOpsPerSec,
        &p.MaxValueSize, &p.PersistenceEnabled, &p.MetricsRetentionDays)
    return p, err
}

func (q *Queries) ListPublicPlans(ctx context.Context) ([]Plan, error) {
    rows, err := q.db.Query(ctx, `
        SELECT * FROM plans WHERE is_public = true ORDER BY sort_order`)
    // ...
}
```

**Plan upgrade/downgrade:**

```go
// File: internal/tenant/manager.go

func (tm *TenantManager) ChangePlan(tenantID, newPlanID string) error {
    plan, err := tm.queries.GetPlan(context.Background(), newPlanID)
    if err != nil {
        return fmt.Errorf("plan not found: %w", err)
    }

    tenant, err := tm.GetTenant(tenantID)
    if err != nil {
        return err
    }

    // Check if downgrade is possible (current usage fits new limits)
    if tenant.Stats.CurrentMemory > plan.MaxMemory {
        return fmt.Errorf("current memory usage (%d) exceeds new plan limit (%d)",
            tenant.Stats.CurrentMemory, plan.MaxMemory)
    }

    // Apply new quotas
    tenant.Quota = &Quota{
        MaxMemory:      plan.MaxMemory,
        MaxKeys:        plan.MaxKeys,
        MaxConnections: plan.MaxConnections,
        MaxOpsPerSec:   plan.MaxOpsPerSec,
    }

    return tm.registry.Save(tenant)
}
```

**Testing strategy:**

- Test plan seeding creates all default plans
- Test plan lookup returns correct quota values
- Test upgrade applies new limits immediately
- Test downgrade rejects if current usage exceeds limits
- Test usage record generation accuracy

**Success criteria:**

- All plans seeded correctly on first migration
- Plan changes take effect immediately on the tenant
- Usage records are accurate for billing
- Schema supports future plan additions without migration

**Time estimate:** 1 week

---

### Step 13: Stripe Billing Integration

**What we'll do:**

1. Set up Stripe SDK and configure products/prices
2. Implement checkout session creation for plan upgrades
3. Build webhook handler for payment events
4. Track subscription status and sync with tenant plans
5. Handle failed payments and grace periods
6. Build usage-based billing calculation

**Why this matters:**
Billing turns your project into a business. Stripe handles PCI compliance, payment processing, and subscription management so you don't have to. Webhook-driven architecture ensures your system stays in sync with payment status even when users close their browser mid-checkout.

**Detailed implementation:**

**File: `internal/billing/stripe.go`**

```go
package billing

import (
    "fmt"
    "os"

    "github.com/stripe/stripe-go/v76"
    "github.com/stripe/stripe-go/v76/checkout/session"
    "github.com/stripe/stripe-go/v76/subscription"
)

func init() {
    stripe.Key = os.Getenv("STRIPE_SECRET_KEY")
}

// PriceIDs map plan IDs to Stripe Price IDs
var PriceIDs = map[string]string{
    "pro":        "price_pro_monthly_2900",
    "enterprise": "price_enterprise_monthly_9900",
}

func CreateCheckoutSession(tenantID, planID, successURL, cancelURL string) (string, error) {
    priceID, ok := PriceIDs[planID]
    if !ok {
        return "", fmt.Errorf("unknown plan: %s", planID)
    }

    params := &stripe.CheckoutSessionParams{
        Mode: stripe.String(string(stripe.CheckoutSessionModeSubscription)),
        LineItems: []*stripe.CheckoutSessionLineItemParams{
            {Price: stripe.String(priceID), Quantity: stripe.Int64(1)},
        },
        SuccessURL: stripe.String(successURL),
        CancelURL:  stripe.String(cancelURL),
        Metadata:   map[string]string{"tenant_id": tenantID, "plan_id": planID},
    }

    s, err := session.New(params)
    if err != nil {
        return "", err
    }
    return s.URL, nil
}

func CancelSubscription(subscriptionID string) error {
    _, err := subscription.Cancel(subscriptionID, nil)
    return err
}
```

**File: `internal/billing/webhooks.go`**

```go
package billing

import (
    "encoding/json"
    "io"
    "log"
    "net/http"
    "os"

    "github.com/stripe/stripe-go/v76/webhook"
)

var webhookSecret = os.Getenv("STRIPE_WEBHOOK_SECRET")

func HandleWebhook(w http.ResponseWriter, r *http.Request) {
    body, _ := io.ReadAll(r.Body)
    event, err := webhook.ConstructEvent(body,
        r.Header.Get("Stripe-Signature"), webhookSecret)
    if err != nil {
        http.Error(w, "invalid signature", http.StatusBadRequest)
        return
    }

    switch event.Type {
    case "checkout.session.completed":
        var session stripe.CheckoutSession
        json.Unmarshal(event.Data.Raw, &session)
        tenantID := session.Metadata["tenant_id"]
        planID := session.Metadata["plan_id"]
        // Update tenant plan in database
        log.Printf("Tenant %s upgraded to %s", tenantID, planID)

    case "invoice.payment_failed":
        // Send warning email, start grace period
        log.Printf("Payment failed for subscription")

    case "customer.subscription.deleted":
        // Downgrade tenant to free plan
        log.Printf("Subscription cancelled — downgrading to free")
    }

    w.WriteHeader(http.StatusOK)
}
```

**File: `internal/billing/usage.go`**

```go
package billing

import (
    "context"
    "time"

    "github.com/jackc/pgx/v5/pgxpool"
)

type UsageCalculator struct {
    pool *pgxpool.Pool
}

// CalculateMonthlyUsage computes billable usage for a tenant.
func (uc *UsageCalculator) CalculateMonthlyUsage(
    ctx context.Context, tenantID string, month time.Time,
) (*UsageReport, error) {
    start := time.Date(month.Year(), month.Month(), 1, 0, 0, 0, 0, time.UTC)
    end := start.AddDate(0, 1, 0)

    var report UsageReport
    err := uc.pool.QueryRow(ctx, `
        SELECT
            MAX(total_ops) - MIN(total_ops) AS total_operations,
            MAX(current_memory)              AS peak_memory_bytes,
            MAX(current_keys)                AS peak_keys,
            AVG(current_memory)              AS avg_memory_bytes
        FROM metrics_snapshots
        WHERE tenant_id = $1
          AND captured_at BETWEEN $2 AND $3`,
        tenantID, start, end,
    ).Scan(&report.TotalOps, &report.PeakMemory,
        &report.PeakKeys, &report.AvgMemory)

    report.TenantID = tenantID
    report.PeriodStart = start
    report.PeriodEnd = end
    return &report, err
}

type UsageReport struct {
    TenantID    string
    PeriodStart time.Time
    PeriodEnd   time.Time
    TotalOps    int64
    PeakMemory  int64
    PeakKeys    int64
    AvgMemory   float64
}
```

**Testing strategy:**

- Use Stripe test mode for all development
- Test webhook signature verification
- Test checkout flow end-to-end with Stripe CLI
- Test failed payment handling and grace periods
- Test usage calculation accuracy against known data

**Success criteria:**

- Users can upgrade plans via Stripe Checkout
- Webhooks update tenant plans automatically
- Failed payments trigger notifications and grace periods
- Usage reports are accurate for billing

**Time estimate:** 1.5 weeks

---

### Step 14: Build Web Dashboard — Foundation

**What we'll do:**

1. Set up Vite + React + TypeScript project (already scaffolded in `web/`)
2. Implement authentication pages (Login, Signup)
3. Build the authenticated dashboard layout with sidebar navigation
4. Create API client layer with token management
5. Implement tenant creation and listing views
6. Add settings page for API key management

**Why this matters:**
The web dashboard is the primary interface for non-technical users. A polished dashboard builds trust and reduces support burden. The existing homepage (`web/src/Home.tsx`) and docs page are already built—now we need the authenticated experience where users actually manage their Redis instances.

**Detailed implementation:**

**File: `web/src/api/client.ts`**

```typescript
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

class APIClient {
  private token: string | null = null;

  setToken(token: string) {
    this.token = token;
    localStorage.setItem("access_token", token);
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
    };

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

    if (res.status === 401) {
      // Token expired — try refresh
      await this.refreshToken();
      return this.request(path, options);
    }

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || "Request failed");
    }

    return res.json();
  }

  // Auth
  signup(data: { name: string; email: string; password: string }) {
    return this.request("/api/v1/auth/signup", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  login(data: { email: string; password: string }) {
    return this.request("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Tenants
  listTenants() {
    return this.request<Tenant[]>("/api/v1/tenants");
  }

  createTenant(data: { name: string; plan: string }) {
    return this.request<Tenant>("/api/v1/tenants", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  deleteTenant(id: string) {
    return this.request(`/api/v1/tenants/${id}`, { method: "DELETE" });
  }

  // Metrics
  getTenantMetrics(id: string) {
    return this.request<MetricsSnapshot>(`/api/v1/tenants/${id}/metrics`);
  }

  // API Keys
  createAPIKey(tenantID: string, data: { name: string }) {
    return this.request(`/api/v1/tenants/${tenantID}/api-keys`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }
}

export const api = new APIClient();
```

**File: `web/src/pages/Dashboard.tsx`**

```tsx
import { useEffect, useState } from "react";
import { api } from "../api/client";

export default function Dashboard() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listTenants()
      .then(setTenants)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Your Redis Instances</h1>
        <button onClick={() => setShowCreate(true)}>+ New Instance</button>
      </header>

      <div className="tenant-grid">
        {tenants.map((t) => (
          <TenantCard key={t.id} tenant={t} />
        ))}
      </div>
    </div>
  );
}
```

**Key components to build:**

| Component           | Purpose                                          |
| ------------------- | ------------------------------------------------ |
| `TenantCard`        | Shows tenant name, status, memory/key usage bars |
| `CreateTenantModal` | Plan selection + name input form                 |
| `APIKeyManager`     | List, create, revoke API keys                    |
| `UsageChart`        | Line chart of ops/memory over time               |
| `PlanSelector`      | Compare plans and upgrade/downgrade              |

**Testing strategy:**

- Component tests with React Testing Library
- API client tests with mocked fetch
- E2E tests with Playwright for critical flows (signup → create tenant → view metrics)

**Success criteria:**

- Users can sign up, log in, and manage tenants
- Dashboard loads in <2 seconds
- All API errors displayed as user-friendly messages
- Responsive layout works on mobile

**Time estimate:** 2 weeks

---

### Step 15: Build Metrics Dashboard UI

**What we'll do:**

1. Create real-time metrics display with auto-refresh
2. Build interactive charts for operations, latency, and memory
3. Implement time range selector (1h, 6h, 24h, 7d, 30d)
4. Add comparison view (current period vs previous)
5. Show quota usage gauges with warning thresholds
6. Build alerting configuration UI

**Why this matters:**
The metrics dashboard is where users spend most of their time. It shows the health and performance of their Redis instances. Good visualizations help users optimize their usage, spot issues early, and make informed decisions about plan upgrades. This is a key differentiator from competitors.

**Detailed implementation:**

**File: `web/src/components/dashboard/MetricsPanel.tsx`**

```tsx
import { useEffect, useState } from "react";
import { api } from "../../api/client";

interface MetricsPanelProps {
  tenantID: string;
  timeRange: "1h" | "6h" | "24h" | "7d" | "30d";
}

export default function MetricsPanel({
  tenantID,
  timeRange,
}: MetricsPanelProps) {
  const [metrics, setMetrics] = useState<MetricsHistory | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      api.getTenantMetrics(tenantID).then(setMetrics);
    }, 5000); // Refresh every 5 seconds

    return () => clearInterval(interval);
  }, [tenantID]);

  return (
    <div className="metrics-grid">
      {/* Key Stats */}
      <StatCard
        label="Operations/sec"
        value={metrics?.opsPerSec}
        trend={metrics?.opsTrend}
      />
      <StatCard
        label="P95 Latency"
        value={`${metrics?.p95}ms`}
        threshold={10}
      />
      <StatCard
        label="Memory Used"
        value={formatBytes(metrics?.memory)}
        quota={metrics?.memoryQuota}
      />
      <StatCard
        label="Active Keys"
        value={metrics?.keys}
        quota={metrics?.keysQuota}
      />

      {/* Charts */}
      <OpsChart data={metrics?.opsHistory} timeRange={timeRange} />
      <LatencyChart data={metrics?.latencyHistory} timeRange={timeRange} />
      <MemoryChart data={metrics?.memoryHistory} quota={metrics?.memoryQuota} />

      {/* Quota Gauges */}
      <QuotaGauge
        label="Memory"
        used={metrics?.memory}
        limit={metrics?.memoryQuota}
        warnAt={0.8}
      />
      <QuotaGauge
        label="Keys"
        used={metrics?.keys}
        limit={metrics?.keysQuota}
        warnAt={0.8}
      />
      <QuotaGauge
        label="Connections"
        used={metrics?.connections}
        limit={metrics?.connQuota}
        warnAt={0.9}
      />
    </div>
  );
}
```

**Chart library recommendation:** Use `recharts` or `lightweight-charts` for performant rendering of time-series data with thousands of data points.

**Testing strategy:**

- Snapshot tests for chart components
- Test auto-refresh behavior and cleanup
- Test with large datasets (10K+ data points)
- Visual regression testing for chart accuracy

**Success criteria:**

- Charts render smoothly with 30-day data
- Auto-refresh doesn't cause memory leaks
- Quota gauges clearly show warning states
- Time range switching is instant (data cached client-side)

**Time estimate:** 1.5 weeks

---

### Step 16: Build CLI Management Tool

**What we'll do:**

1. Build a CLI tool using `cobra` for command structure
2. Implement tenant management commands (create, list, delete, info)
3. Add metrics viewing commands with table formatting
4. Build API key management commands
5. Add configuration management (profiles, regions)
6. Implement data import/export commands

**Why this matters:**
Power users and DevOps teams prefer CLI tools for automation and scripting. A well-built CLI enables infrastructure-as-code workflows, CI/CD integration, and headless server management. It's also faster than a web dashboard for repetitive tasks.

**Detailed implementation:**

**File: `cmd/cli/main.go`**

```go
package main

import (
    "fmt"
    "os"

    "github.com/spf13/cobra"
)

var rootCmd = &cobra.Command{
    Use:   "bytejar",
    Short: "ByteJar CLI — Manage your Redis-as-a-Service instances",
}

func init() {
    rootCmd.AddCommand(tenantCmd)
    rootCmd.AddCommand(metricsCmd)
    rootCmd.AddCommand(apiKeyCmd)
    rootCmd.AddCommand(configCmd)
}

// --- Tenant commands ---

var tenantCmd = &cobra.Command{
    Use:   "tenant",
    Short: "Manage tenants",
}

var tenantListCmd = &cobra.Command{
    Use:   "list",
    Short: "List all tenants",
    RunE: func(cmd *cobra.Command, args []string) error {
        client := newAPIClient()
        tenants, err := client.ListTenants()
        if err != nil {
            return err
        }

        table := newTable("ID", "Name", "Plan", "Status", "Memory", "Keys")
        for _, t := range tenants {
            table.AddRow(t.ID, t.Name, t.Plan, t.Status,
                formatBytes(t.MemoryUsed), fmt.Sprintf("%d", t.KeyCount))
        }
        table.Render()
        return nil
    },
}

var tenantCreateCmd = &cobra.Command{
    Use:   "create [name]",
    Short: "Create a new tenant",
    Args:  cobra.ExactArgs(1),
    RunE: func(cmd *cobra.Command, args []string) error {
        plan, _ := cmd.Flags().GetString("plan")
        client := newAPIClient()
        tenant, err := client.CreateTenant(args[0], plan)
        if err != nil {
            return err
        }
        fmt.Printf("✓ Tenant created: %s (plan: %s)\n", tenant.ID, tenant.Plan)
        return nil
    },
}

// --- Metrics commands ---

var metricsCmd = &cobra.Command{
    Use:   "metrics [tenant-id]",
    Short: "View tenant metrics",
    Args:  cobra.ExactArgs(1),
    RunE: func(cmd *cobra.Command, args []string) error {
        client := newAPIClient()
        m, err := client.GetMetrics(args[0])
        if err != nil {
            return err
        }

        table := newTable("Metric", "Current", "Peak", "Quota")
        table.AddRow("Memory", formatBytes(m.Memory),
            formatBytes(m.PeakMemory), formatBytes(m.MemoryQuota))
        table.AddRow("Keys", fmt.Sprintf("%d", m.Keys),
            fmt.Sprintf("%d", m.PeakKeys), fmt.Sprintf("%d", m.KeysQuota))
        table.AddRow("Ops/sec", fmt.Sprintf("%d", m.OpsPerSec), "-",
            fmt.Sprintf("%d", m.OpsQuota))
        table.AddRow("P95 Latency", fmt.Sprintf("%dμs", m.P95), "-", "-")
        table.Render()
        return nil
    },
}

func main() {
    if err := rootCmd.Execute(); err != nil {
        os.Exit(1)
    }
}
```

**Example CLI session:**

```bash
$ bytejar tenant list
┌──────────────┬──────────┬──────┬────────┬─────────┬───────┐
│ ID           │ Name     │ Plan │ Status │ Memory  │ Keys  │
├──────────────┼──────────┼──────┼────────┼─────────┼───────┤
│ t_abc123     │ prod-app │ pro  │ active │ 512 MB  │ 45000 │
│ t_xyz789     │ staging  │ free │ active │ 12 MB   │ 3200  │
└──────────────┴──────────┴──────┴────────┴─────────┴───────┘

$ bytejar metrics t_abc123
┌─────────────┬─────────┬─────────┬──────────┐
│ Metric      │ Current │ Peak    │ Quota    │
├─────────────┼─────────┼─────────┼──────────┤
│ Memory      │ 512 MB  │ 780 MB  │ 1 GB     │
│ Keys        │ 45000   │ 62000   │ 1000000  │
│ Ops/sec     │ 3400    │ -       │ 10000    │
│ P95 Latency │ 850μs   │ -       │ -        │
└─────────────┴─────────┴─────────┴──────────┘
```

**Testing strategy:**

- Test each command with mocked API responses
- Test error handling (network failures, invalid input)
- Test table formatting with edge cases
- Test config file loading and profiles

**Success criteria:**

- All CRUD operations work via CLI
- Output is well-formatted and machine-parseable
- Config profiles support multiple environments
- Commands complete in <500ms

**Time estimate:** 1 week

---

## Phase 5: Deployment & Infrastructure (Weeks 12-14)

### Step 17: Docker Containerization

**What we'll do:**

1. Create multi-stage Dockerfiles for Go services (server, API)
2. Create Dockerfile for the web dashboard (Vite build → Nginx)
3. Build a Docker Compose file for local development
4. Optimize image sizes (from ~800MB to ~20MB using scratch/distroless)
5. Configure health checks and resource limits
6. Set up volume mounts for persistent data

**Why this matters:**
Containers ensure your application runs identically in development, staging, and production. Docker Compose lets new developers start the entire stack with a single command. Small, optimized images reduce deployment time and attack surface.

**Detailed implementation:**

**File: `deployments/docker/Dockerfile.server`**

```dockerfile
# ─── Build Stage ──────────────────────────────────────────────────────────
FROM golang:1.24-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" \
    -o /bytejar-server ./cmd/server

# ─── Runtime Stage ────────────────────────────────────────────────────────
FROM gcr.io/distroless/static-debian12:nonroot

COPY --from=builder /bytejar-server /bytejar-server
COPY --from=builder /app/data /data

EXPOSE 6380
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
    CMD ["/bytejar-server", "healthcheck"]

ENTRYPOINT ["/bytejar-server"]
```

**File: `deployments/docker/Dockerfile.api`**

```dockerfile
FROM golang:1.24-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" \
    -o /bytejar-api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot

COPY --from=builder /bytejar-api /bytejar-api

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s \
    CMD ["/bytejar-api", "healthcheck"]

ENTRYPOINT ["/bytejar-api"]
```

**File: `deployments/docker/Dockerfile.web`**

```dockerfile
FROM node:20-alpine AS builder

WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY deployments/docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
```

**File: `deployments/docker-compose.yml`**

```yaml
version: "3.8"

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: bytejar
      POSTGRES_USER: bytejar
      POSTGRES_PASSWORD: bytejar_dev
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: pg_isready -U bytejar
      interval: 5s

  server:
    build:
      context: ../..
      dockerfile: deployments/docker/Dockerfile.server
    ports:
      - "6380:6380"
    environment:
      DATABASE_URL: postgres://bytejar:bytejar_dev@postgres:5432/bytejar?sslmode=disable
      SNAPSHOT_DIR: /data
    volumes:
      - snapshots:/data
    depends_on:
      postgres:
        condition: service_healthy

  api:
    build:
      context: ../..
      dockerfile: deployments/docker/Dockerfile.api
    ports:
      - "8080:8080"
    environment:
      DATABASE_URL: postgres://bytejar:bytejar_dev@postgres:5432/bytejar?sslmode=disable
      JWT_SECRET: dev-secret-change-in-production
      STRIPE_SECRET_KEY: sk_test_...
    depends_on:
      postgres:
        condition: service_healthy

  web:
    build:
      context: ../..
      dockerfile: deployments/docker/Dockerfile.web
    ports:
      - "3000:80"
    depends_on:
      - api

  migrate:
    build:
      context: ../..
      dockerfile: deployments/docker/Dockerfile.api
    command: ["/bytejar-api", "migrate"]
    environment:
      DATABASE_URL: postgres://bytejar:bytejar_dev@postgres:5432/bytejar?sslmode=disable
    depends_on:
      postgres:
        condition: service_healthy

volumes:
  pgdata:
  snapshots:
```

**Testing strategy:**

- `docker compose up` starts all services successfully
- Health checks pass within 30 seconds
- Data persists across container restarts (volumes)
- Image sizes are under 30MB for Go services

**Success criteria:**

- New developer can run `docker compose up` and have everything working
- Go images are <30MB, web image is <50MB
- All services healthy within 60 seconds of startup
- Data survives `docker compose down && docker compose up`

**Time estimate:** 1 week

---

### Step 18: CI/CD Pipeline

**What we'll do:**

1. Set up GitHub Actions for testing on every push
2. Add linting with `golangci-lint` and `eslint`
3. Build and push Docker images to container registry
4. Implement staging deployment on PR merge
5. Add production deployment with manual approval
6. Configure secret management for credentials

**Why this matters:**
CI/CD automates the tedious parts of software delivery—running tests, checking code quality, building artifacts, and deploying. Without CI/CD, deployments are manual, error-prone, and terrifying. With it, you can deploy multiple times a day with confidence.

**Detailed implementation:**

**File: `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test-go:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_DB: bytejar_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-go@v5
        with:
          go-version: "1.24"

      - name: Lint
        uses: golangci/golangci-lint-action@v4

      - name: Test
        run: go test -race -coverprofile=coverage.out ./...
        env:
          DATABASE_URL: postgres://test:test@localhost:5432/bytejar_test?sslmode=disable

      - name: Upload coverage
        uses: codecov/codecov-action@v4

  test-web:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: cd web && npm ci
      - run: cd web && npm run lint
      - run: cd web && npm run build

  build-images:
    needs: [test-go, test-web]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Build and push server
        uses: docker/build-push-action@v5
        with:
          context: .
          file: deployments/docker/Dockerfile.server
          push: true
          tags: ghcr.io/${{ github.repository }}/server:${{ github.sha }}

      - name: Build and push API
        uses: docker/build-push-action@v5
        with:
          context: .
          file: deployments/docker/Dockerfile.api
          push: true
          tags: ghcr.io/${{ github.repository }}/api:${{ github.sha }}
```

**Testing strategy:**

- CI runs on every push and PR
- Tests run with race detector enabled
- Linting catches style and bug issues
- Build verification ensures Docker images compile

**Success criteria:**

- All tests pass in CI before merge is allowed
- Docker images built and pushed on main branch
- CI completes in <5 minutes
- Failed CI blocks PR merging

**Time estimate:** 1 week

---

### Step 19: Kubernetes Deployment

**What we'll do:**

1. Create Kubernetes manifests for all services
2. Configure ConfigMaps and Secrets for environment configuration
3. Set up Horizontal Pod Autoscaler (HPA) for the API server
4. Implement PersistentVolumeClaims for snapshot data
5. Configure Ingress rules with TLS termination
6. Add readiness/liveness probes

**Why this matters:**
Kubernetes provides automatic scaling, self-healing, rolling updates, and service discovery. It's the industry standard for running production services. Proper K8s configuration means your service can scale from 10 to 10,000 tenants without manual intervention.

**Detailed implementation:**

**File: `deployments/kubernetes/deployment.yaml`**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: bytejar-server
  labels:
    app: bytejar
    component: server
spec:
  replicas: 2
  selector:
    matchLabels:
      app: bytejar
      component: server
  template:
    metadata:
      labels:
        app: bytejar
        component: server
    spec:
      containers:
        - name: server
          image: ghcr.io/bytejar/server:latest
          ports:
            - containerPort: 6380
              name: resp
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: bytejar-secrets
                  key: database-url
            - name: SNAPSHOT_DIR
              value: /data
          volumeMounts:
            - name: snapshot-data
              mountPath: /data
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "2Gi"
              cpu: "2000m"
          livenessProbe:
            tcpSocket:
              port: 6380
            initialDelaySeconds: 10
            periodSeconds: 15
          readinessProbe:
            tcpSocket:
              port: 6380
            initialDelaySeconds: 5
            periodSeconds: 5
      volumes:
        - name: snapshot-data
          persistentVolumeClaim:
            claimName: bytejar-snapshots

---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: bytejar-api
  labels:
    app: bytejar
    component: api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: bytejar
      component: api
  template:
    metadata:
      labels:
        app: bytejar
        component: api
    spec:
      containers:
        - name: api
          image: ghcr.io/bytejar/api:latest
          ports:
            - containerPort: 8080
              name: http
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: bytejar-secrets
                  key: database-url
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: bytejar-secrets
                  key: jwt-secret
          resources:
            requests:
              memory: "128Mi"
              cpu: "100m"
            limits:
              memory: "512Mi"
              cpu: "1000m"
          livenessProbe:
            httpGet:
              path: /healthz
              port: 8080
            initialDelaySeconds: 5
          readinessProbe:
            httpGet:
              path: /readyz
              port: 8080
            initialDelaySeconds: 3
```

**File: `deployments/kubernetes/service.yaml`**

```yaml
apiVersion: v1
kind: Service
metadata:
  name: bytejar-server
spec:
  selector:
    app: bytejar
    component: server
  ports:
    - port: 6380
      targetPort: 6380
      name: resp
  type: ClusterIP

---
apiVersion: v1
kind: Service
metadata:
  name: bytejar-api
spec:
  selector:
    app: bytejar
    component: api
  ports:
    - port: 8080
      targetPort: 8080
      name: http
  type: ClusterIP

---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: bytejar-api-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: bytejar-api
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70

---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: bytejar-ingress
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
spec:
  tls:
    - hosts:
        - api.bytejar.io
      secretName: bytejar-tls
  rules:
    - host: api.bytejar.io
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: bytejar-api
                port:
                  number: 8080
```

**Testing strategy:**

- Deploy to a staging cluster and run smoke tests
- Test rolling updates (zero downtime)
- Test HPA scaling under load (verify pods scale up/down)
- Test pod crash recovery (kill a pod, verify replacement)

**Success criteria:**

- Zero-downtime deployments via rolling updates
- HPA scales from 2→10 pods under load
- Crashed pods restart automatically within 30 seconds
- TLS works end-to-end

**Time estimate:** 1 week

---

## Phase 6: Hardening & Production Readiness (Weeks 15-18)

### Step 20: Build Go Client Library

**What we'll do:**

1. Create a Go client package for connecting to ByteJar
2. Implement connection pooling and retry logic
3. Support all Redis-compatible commands (GET, SET, DEL, etc.)
4. Add context support for deadlines and cancellation
5. Implement pipeline and batch operations
6. Publish as an importable Go module

**Why this matters:**
A first-party client library gives your users the best possible developer experience. It handles connection management, retries, and protocol details so users can focus on their application logic. A great client library is often the difference between adoption and rejection of a service.

**Detailed implementation:**

**File: `pkg/client/client.go`**

```go
package client

import (
    "bufio"
    "context"
    "fmt"
    "net"
    "sync"
    "time"
)

type Client struct {
    addr     string
    apiKey   string
    conn     net.Conn
    reader   *bufio.Reader
    writer   *bufio.Writer
    mu       sync.Mutex
    timeout  time.Duration
}

type Options struct {
    Addr         string        // host:port
    APIKey       string        // tenant API key
    DialTimeout  time.Duration // connection timeout
    ReadTimeout  time.Duration // per-command read timeout
    WriteTimeout time.Duration
    PoolSize     int           // max connections
    RetryCount   int
}

func New(opts Options) (*Client, error) {
    if opts.DialTimeout == 0 {
        opts.DialTimeout = 5 * time.Second
    }

    conn, err := net.DialTimeout("tcp", opts.Addr, opts.DialTimeout)
    if err != nil {
        return nil, fmt.Errorf("bytejar: dial %s: %w", opts.Addr, err)
    }

    c := &Client{
        addr:    opts.Addr,
        apiKey:  opts.APIKey,
        conn:    conn,
        reader:  bufio.NewReader(conn),
        writer:  bufio.NewWriter(conn),
        timeout: opts.ReadTimeout,
    }

    // Authenticate
    if err := c.auth(); err != nil {
        conn.Close()
        return nil, err
    }

    return c, nil
}

func (c *Client) auth() error {
    return c.sendCommand("AUTH", c.apiKey)
}

// Get retrieves the value for a key.
func (c *Client) Get(ctx context.Context, key string) (string, error) {
    c.mu.Lock()
    defer c.mu.Unlock()

    if err := c.sendCommand("GET", key); err != nil {
        return "", err
    }
    return c.readBulkString()
}

// Set stores a key-value pair with optional TTL.
func (c *Client) Set(ctx context.Context, key, value string, ttl time.Duration) error {
    c.mu.Lock()
    defer c.mu.Unlock()

    if ttl > 0 {
        return c.sendCommand("SET", key, value, "EX",
            fmt.Sprintf("%d", int(ttl.Seconds())))
    }
    return c.sendCommand("SET", key, value)
}

// Del removes one or more keys.
func (c *Client) Del(ctx context.Context, keys ...string) (int64, error) {
    c.mu.Lock()
    defer c.mu.Unlock()

    args := append([]string{"DEL"}, keys...)
    if err := c.sendCommand(args...); err != nil {
        return 0, err
    }
    return c.readInteger()
}

// Close terminates the connection.
func (c *Client) Close() error {
    return c.conn.Close()
}

func (c *Client) sendCommand(args ...string) error {
    // Write RESP array
    fmt.Fprintf(c.writer, "*%d\r\n", len(args))
    for _, arg := range args {
        fmt.Fprintf(c.writer, "$%d\r\n%s\r\n", len(arg), arg)
    }
    return c.writer.Flush()
}
```

**Usage example:**

```go
package main

import (
    "context"
    "fmt"
    "time"

    "ByteJar/pkg/client"
)

func main() {
    c, err := client.New(client.Options{
        Addr:   "localhost:6380",
        APIKey: "rsk_live_abc123...",
    })
    if err != nil {
        panic(err)
    }
    defer c.Close()

    ctx := context.Background()

    // Set a key with 1-hour TTL
    c.Set(ctx, "user:1001:name", "Alice", 1*time.Hour)

    // Get the key
    val, _ := c.Get(ctx, "user:1001:name")
    fmt.Println(val) // "Alice"
}
```

**Testing strategy:**

- Integration tests against a running ByteJar server
- Test connection failure and retry behavior
- Test all supported commands
- Benchmark throughput (target: >50K ops/sec per connection)

**Success criteria:**

- Client auto-reconnects on connection drops
- All Redis commands work correctly through the client
- <1ms overhead per operation vs raw TCP
- Clean, idiomatic Go API

**Time estimate:** 1 week

---

### Step 21: Integration & End-to-End Testing

**What we'll do:**

1. Build integration test suite that tests components together
2. Create E2E tests that cover full user workflows
3. Implement test fixtures and data seeding
4. Add load testing with `k6` or `vegeta`
5. Build chaos testing scenarios (kill processes, network partitions)
6. Set up test coverage reporting

**Why this matters:**
Unit tests verify individual functions; integration tests verify that components work together correctly. E2E tests verify the entire user experience from signup to data operations. Without these, you'll ship bugs that only appear when components interact—the most dangerous kind of bug.

**Detailed implementation:**

**File: `tests/integration/tenant_lifecycle_test.go`**

```go
package integration

import (
    "context"
    "testing"
    "time"

    "ByteJar/internal/store"
    "ByteJar/internal/tenant"
)

func TestTenantLifecycle(t *testing.T) {
    ctx := context.Background()
    manager := setupTestManager(t)

    // Create tenant
    ten, err := manager.CreateTenant(ctx, "test-user", "test-tenant",
        &tenant.Quota{
            MaxMemory: 10 * 1024 * 1024,  // 10MB
            MaxKeys:   1000,
            MaxOpsPerSec: 100,
        })
    if err != nil {
        t.Fatalf("CreateTenant: %v", err)
    }

    // Verify tenant is active
    if ten.Status != tenant.StatusActive {
        t.Errorf("expected active, got %s", ten.Status)
    }

    // Perform operations
    ten.Store.ExecuteSet("key1", "value1", 0)
    val, err := ten.Store.ExecuteGet("key1")
    if err != nil || val != "value1" {
        t.Errorf("Get key1: got %q, err %v", val, err)
    }

    // Suspend tenant
    manager.SuspendTenant(ten.ID, "test suspension")
    ten2, _ := manager.GetTenant(ten.ID)
    if ten2.Status != tenant.StatusSuspended {
        t.Errorf("expected suspended, got %s", ten2.Status)
    }

    // Delete tenant
    manager.DeleteTenant(ten.ID)
    _, err = manager.GetTenant(ten.ID)
    if err == nil {
        t.Error("expected error after deletion")
    }
}

func TestQuotaEnforcement(t *testing.T) {
    manager := setupTestManager(t)

    ten, _ := manager.CreateTenant(context.Background(), "user1", "small",
        &tenant.Quota{MaxMemory: 100, MaxKeys: 5})

    // Fill up to quota
    for i := 0; i < 5; i++ {
        ten.Store.ExecuteSet(fmt.Sprintf("k%d", i), "v", 0)
    }

    // This should fail — key quota exceeded
    err := ten.Store.ExecuteSet("k5", "v", 0)
    if err == nil {
        t.Error("expected quota error")
    }
}
```

**Load testing with k6:**

```javascript
// File: tests/load/baseline.js

import redis from "k6/experimental/redis";
import { check } from "k6";

export const options = {
  stages: [
    { duration: "30s", target: 50 }, // ramp up
    { duration: "2m", target: 100 }, // sustained load
    { duration: "30s", target: 0 }, // ramp down
  ],
  thresholds: {
    redis_command_duration: ["p(95)<10"], // 95th percentile < 10ms
    redis_command_errors: ["rate<0.01"], // error rate < 1%
  },
};

const client = new redis.Client("redis://localhost:6380");

export default function () {
  const key = `user:${__VU}:${__ITER}`;
  client.set(key, "benchmark-value", 60);

  const val = client.get(key);
  check(val, { "get returns value": (v) => v === "benchmark-value" });

  client.del(key);
}
```

**Testing strategy:**

- Integration tests run in CI with real PostgreSQL
- E2E tests run against Docker Compose stack
- Load tests run weekly against staging
- Chaos tests run monthly

**Success criteria:**

- 95% code coverage on critical paths
- Load test sustains 10K ops/sec with P95 <10ms
- No data corruption under concurrent access
- Chaos tests recover within 60 seconds

**Time estimate:** 2 weeks

---

### Step 22: Security Hardening

**What we'll do:**

1. Implement TLS encryption for all connections (RESP and HTTP)
2. Add input validation and sanitization on all endpoints
3. Implement SQL injection prevention (parameterized queries)
4. Add audit logging for all tenant operations
5. Configure security headers (HSTS, CSP, X-Frame-Options)
6. Implement IP whitelisting per tenant (optional)
7. Add brute-force protection on login

**Why this matters:**
Security breaches destroy businesses. Multi-tenant systems are especially attractive targets because one breach can expose many customers' data. Every layer of defense reduces risk—encryption prevents eavesdropping, input validation prevents injection, audit logs enable forensics.

**Detailed implementation:**

**TLS configuration:**

```go
// File: cmd/server/main.go

func startTLSServer(addr string) error {
    cert, err := tls.LoadX509KeyPair("certs/server.crt", "certs/server.key")
    if err != nil {
        return err
    }

    config := &tls.Config{
        Certificates: []tls.Certificate{cert},
        MinVersion:   tls.VersionTLS12,
        CipherSuites: []uint16{
            tls.TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384,
            tls.TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256,
        },
    }

    listener, err := tls.Listen("tcp", addr, config)
    // ... accept connections
}
```

**Audit logging:**

```go
// File: internal/audit/logger.go

type AuditEvent struct {
    Timestamp  time.Time `json:"timestamp"`
    TenantID   string    `json:"tenant_id"`
    UserID     string    `json:"user_id"`
    Action     string    `json:"action"`
    Resource   string    `json:"resource"`
    IPAddress  string    `json:"ip_address"`
    Success    bool      `json:"success"`
    Details    string    `json:"details,omitempty"`
}

func LogAuditEvent(event AuditEvent) {
    event.Timestamp = time.Now()
    data, _ := json.Marshal(event)
    auditLogger.Println(string(data))

    // Also persist to database for querying
    db.Exec(`INSERT INTO audit_log
        (tenant_id, user_id, action, resource, ip_address, success, details)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        event.TenantID, event.UserID, event.Action,
        event.Resource, event.IPAddress, event.Success, event.Details)
}
```

**Security headers middleware:**

```go
func SecurityHeaders(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        w.Header().Set("X-Content-Type-Options", "nosniff")
        w.Header().Set("X-Frame-Options", "DENY")
        w.Header().Set("X-XSS-Protection", "1; mode=block")
        w.Header().Set("Strict-Transport-Security",
            "max-age=31536000; includeSubDomains")
        w.Header().Set("Content-Security-Policy",
            "default-src 'self'; script-src 'self'")
        w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
        next.ServeHTTP(w, r)
    })
}
```

**Login brute-force protection:**

```go
type LoginAttemptTracker struct {
    attempts map[string]*attempts  // email -> attempts
    mu       sync.Mutex
}

type attempts struct {
    count    int
    lastFail time.Time
    lockedUntil time.Time
}

func (lat *LoginAttemptTracker) RecordFailure(email string) {
    lat.mu.Lock()
    defer lat.mu.Unlock()

    a := lat.attempts[email]
    if a == nil {
        a = &attempts{}
        lat.attempts[email] = a
    }

    a.count++
    a.lastFail = time.Now()

    // Lock after 5 failures for 15 minutes
    if a.count >= 5 {
        a.lockedUntil = time.Now().Add(15 * time.Minute)
    }
}

func (lat *LoginAttemptTracker) IsLocked(email string) bool {
    lat.mu.Lock()
    defer lat.mu.Unlock()

    a := lat.attempts[email]
    if a == nil { return false }
    return time.Now().Before(a.lockedUntil)
}
```

**Testing strategy:**

- Penetration test with OWASP ZAP
- Test TLS certificate validation
- Test SQL injection attempts are blocked
- Test brute-force lockout triggers correctly
- Audit log completeness verification

**Success criteria:**

- All connections encrypted with TLS 1.2+
- No SQL injection vulnerabilities
- Audit trail complete for compliance
- Brute-force protection locks after 5 failed attempts
- Security headers present on all HTTP responses

**Time estimate:** 1.5 weeks

---

### Step 23: Performance Optimization

**What we'll do:**

1. Profile CPU and memory usage under load
2. Optimize hot paths (Get/Set operations) with benchmarks
3. Implement connection pooling for PostgreSQL queries
4. Add caching layer for frequently accessed metadata
5. Optimize snapshot serialization speed
6. Reduce memory allocations with object pooling

**Why this matters:**
Performance is a feature. Users choose your service based on latency guarantees. Every microsecond saved on the hot path multiplies across millions of operations. Profiling identifies bottlenecks you'd never find by reading code alone.

**Detailed implementation:**

**Benchmark suite:**

```go
// File: internal/store/store_bench_test.go

func BenchmarkSetString(b *testing.B) {
    s := NewStore()
    b.ResetTimer()

    for i := 0; i < b.N; i++ {
        key := fmt.Sprintf("key:%d", i)
        s.ExecuteSet(key, "value", 0)
    }
}

func BenchmarkGetString(b *testing.B) {
    s := NewStore()
    for i := 0; i < 10000; i++ {
        s.ExecuteSet(fmt.Sprintf("key:%d", i), "value", 0)
    }
    b.ResetTimer()

    for i := 0; i < b.N; i++ {
        key := fmt.Sprintf("key:%d", i%10000)
        s.ExecuteGet(key)
    }
}

func BenchmarkConcurrentAccess(b *testing.B) {
    s := NewStore()
    b.RunParallel(func(pb *testing.PB) {
        i := 0
        for pb.Next() {
            key := fmt.Sprintf("key:%d", i)
            if i%2 == 0 {
                s.ExecuteSet(key, "value", 0)
            } else {
                s.ExecuteGet(key)
            }
            i++
        }
    })
}
```

**Object pooling for RESP protocol:**

```go
// File: internal/protocol/pool.go

var bufPool = sync.Pool{
    New: func() interface{} {
        return make([]byte, 0, 4096)
    },
}

var commandPool = sync.Pool{
    New: func() interface{} {
        return &Command{Args: make([]string, 0, 8)}
    },
}

func (p *Parser) Parse() (*Command, error) {
    cmd := commandPool.Get().(*Command)
    cmd.Args = cmd.Args[:0] // reset without allocating

    // ... parse command ...

    return cmd, nil
}

func ReleaseCommand(cmd *Command) {
    commandPool.Put(cmd)
}
```

**CPU profiling setup:**

```go
// File: cmd/server/profiling.go

import _ "net/http/pprof"

func startProfiling() {
    go func() {
        log.Println("pprof available at http://localhost:6060/debug/pprof/")
        http.ListenAndServe(":6060", nil)
    }()
}

// Then profile with:
// go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30
// go tool pprof http://localhost:6060/debug/pprof/heap
```

**Performance targets:**

| Operation                 | Target Latency | Current | Optimized |
| ------------------------- | -------------- | ------- | --------- |
| GET (string)              | <100μs         | ~150μs  | ~60μs     |
| SET (string)              | <200μs         | ~250μs  | ~90μs     |
| DEL                       | <100μs         | ~120μs  | ~50μs     |
| Connection auth           | <1ms           | ~2ms    | ~500μs    |
| Snapshot save (100K keys) | <3s            | ~5s     | ~2s       |

**Testing strategy:**

- Benchmark before and after every optimization
- Profile with pprof under realistic load
- Memory allocation profiling to find heap pressure
- Compare performance across Go versions

**Success criteria:**

- P99 latency <1ms for GET/SET operations
- Zero-allocation hot paths where possible
- Memory usage stable under sustained load (no leaks)
- 100K ops/sec on a single core

**Time estimate:** 1.5 weeks

---

### Step 24: Structured Logging & Error Tracking

**What we'll do:**

1. Replace `log.Printf` with structured logging (`slog` or `zerolog`)
2. Add log levels (DEBUG, INFO, WARN, ERROR)
3. Implement correlation IDs across request lifecycle
4. Set up centralized log aggregation (ELK or Loki)
5. Add error tracking with Sentry integration
6. Build alert rules for critical errors

**Why this matters:**
When something breaks in production at 3 AM, logs are your lifeline. Structured logs are machine-parseable, searchable, and filterable. Error tracking automatically groups and deduplicates issues. Without these, debugging production issues is like searching for a needle in a haystack—blindfolded.

**Detailed implementation:**

**File: `internal/logging/logger.go`**

```go
package logging

import (
    "log/slog"
    "os"
)

func NewLogger(level string) *slog.Logger {
    var logLevel slog.Level
    switch level {
    case "debug":
        logLevel = slog.LevelDebug
    case "warn":
        logLevel = slog.LevelWarn
    case "error":
        logLevel = slog.LevelError
    default:
        logLevel = slog.LevelInfo
    }

    opts := &slog.HandlerOptions{Level: logLevel}

    var handler slog.Handler
    if os.Getenv("LOG_FORMAT") == "json" {
        handler = slog.NewJSONHandler(os.Stdout, opts)
    } else {
        handler = slog.NewTextHandler(os.Stdout, opts)
    }

    return slog.New(handler)
}

// Usage:
// logger.Info("tenant created",
//     "tenant_id", tenant.ID,
//     "plan", tenant.Plan,
//     "user_id", userID,
// )
//
// logger.Error("quota exceeded",
//     "tenant_id", tenant.ID,
//     "quota_type", "memory",
//     "current", usage.Memory,
//     "limit", quota.MaxMemory,
// )
```

**Correlation ID propagation:**

```go
// Inject into every request via middleware
func CorrelationID(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        id := r.Header.Get("X-Correlation-ID")
        if id == "" {
            id = uuid.New().String()
        }

        ctx := context.WithValue(r.Context(), "correlation_id", id)
        w.Header().Set("X-Correlation-ID", id)

        // Log start and end of request with correlation ID
        logger := slog.With("correlation_id", id)
        logger.Info("request started",
            "method", r.Method,
            "path", r.URL.Path,
        )

        next.ServeHTTP(w, r.WithContext(ctx))
    })
}
```

**Sentry error tracking:**

```go
import "github.com/getsentry/sentry-go"

func init() {
    sentry.Init(sentry.ClientOptions{
        Dsn:              os.Getenv("SENTRY_DSN"),
        Environment:      os.Getenv("APP_ENV"),
        TracesSampleRate: 0.1,
    })
}

// Use in error handlers:
func handleError(err error, ctx context.Context) {
    sentry.WithScope(func(scope *sentry.Scope) {
        scope.SetTag("tenant_id", tenantIDFromCtx(ctx))
        scope.SetTag("correlation_id", corrIDFromCtx(ctx))
        sentry.CaptureException(err)
    })
}
```

**Log output example (JSON mode):**

```json
{
  "time": "2024-03-15T10:30:45.123Z",
  "level": "INFO",
  "msg": "operation completed",
  "correlation_id": "abc-123-def",
  "tenant_id": "t_abc123",
  "operation": "SET",
  "key": "user:1001",
  "duration_us": 85,
  "memory_delta": 128
}
```

**Testing strategy:**

- Verify structured log output format
- Test log level filtering
- Test correlation ID propagation across components
- Test Sentry integration captures errors correctly

**Success criteria:**

- All logs are structured JSON in production
- Every request has a correlation ID traceable across services
- Critical errors automatically create Sentry issues
- Log volume manageable (<10GB/day at baseline)

**Time estimate:** 1 week

---

## Phase 7: Documentation & Launch (Weeks 19-22)

### Step 25: Documentation & API Reference

**What we'll do:**

1. Write comprehensive API reference documentation
2. Create getting-started guides with code samples
3. Build interactive API explorer (Swagger/OpenAPI)
4. Document all supported Redis commands
5. Write deployment and operations runbooks
6. Create architecture decision records (ADRs)

**Why this matters:**
Documentation is the first thing potential users see. Poor docs mean no adoption. API references enable self-service integration. Operations runbooks reduce incident response time. ADRs help future developers (including yourself) understand why decisions were made.

**Detailed implementation:**

**File: `docs/API.md`**

```markdown
# ByteJar API Reference

## Base URL

- Production: `https://api.bytejar.io/api/v1`
- Staging: `https://staging-api.bytejar.io/api/v1`

## Authentication

All API requests require a Bearer token in the `Authorization` header:
```

Authorization: Bearer <access_token>

````

## Endpoints

### Auth

#### POST /auth/signup
Create a new account.

**Request Body:**
| Field | Type | Required | Description |
|---|---|---|---|
| name | string | Yes | Full name |
| email | string | Yes | Email address |
| password | string | Yes | Min 8 characters |

**Response (201):**
```json
{
    "user_id": "usr_abc123",
    "access_token": "eyJhbG...",
    "refresh_token": "a1b2c3d4..."
}
````

### Tenants

#### POST /tenants

Create a new Redis instance.

**Request Body:**
| Field | Type | Required | Description |
|---|---|---|---|
| name | string | Yes | Instance name |
| plan | string | Yes | `free`, `pro`, or `enterprise` |
| region | string | No | `us-east-1` (default) |

#### GET /tenants

List all your Redis instances.

#### GET /tenants/:id/metrics

Get current metrics for a tenant.

**Query Parameters:**
| Param | Type | Default | Description |
|---|---|---|---|
| range | string | 1h | Time range: 1h, 6h, 24h, 7d, 30d |

````

**File: `docs/REDIS_COMMANDS.md`**

```markdown
# Supported Redis Commands

## String Commands
| Command | Syntax | Description |
|---|---|---|
| GET | `GET key` | Get value by key |
| SET | `SET key value [EX seconds]` | Set key to value with optional TTL |
| DEL | `DEL key [key ...]` | Delete one or more keys |
| EXISTS | `EXISTS key` | Check if key exists (returns 0 or 1) |
| TTL | `TTL key` | Get remaining TTL in seconds |
| EXPIRE | `EXPIRE key seconds` | Set TTL on existing key |
| KEYS | `KEYS pattern` | List keys matching glob pattern |

## List Commands
| Command | Syntax | Description |
|---|---|---|
| LPUSH | `LPUSH key value [value ...]` | Prepend values to list |

## Hash Commands
| Command | Syntax | Description |
|---|---|---|
| HSET | `HSET key field value` | Set hash field |

## Server Commands
| Command | Syntax | Description |
|---|---|---|
| AUTH | `AUTH api_key` | Authenticate with API key |
| PING | `PING` | Health check (returns PONG) |
| INFO | `INFO` | Server information |
````

**File: `docs/DEPLOYMENT.md`**

```markdown
# Deployment Guide

## Prerequisites

- Docker & Docker Compose
- PostgreSQL 16+
- (Optional) Kubernetes cluster

## Quick Start (Docker Compose)

1. Clone the repository
2. Copy `.env.example` to `.env` and configure
3. Run: `docker compose -f deployments/docker-compose.yml up -d`
4. Run migrations: `docker compose exec migrate /bytejar-api migrate`
5. Open the dashboard: http://localhost:3000

## Production Deployment (Kubernetes)

1. Create namespace: `kubectl create namespace bytejar`
2. Create secrets: `kubectl create secret generic bytejar-secrets ...`
3. Apply manifests: `kubectl apply -f deployments/kubernetes/`
4. Verify: `kubectl get pods -n bytejar`

## Environment Variables

| Variable          | Required | Default | Description                   |
| ----------------- | -------- | ------- | ----------------------------- |
| DATABASE_URL      | Yes      | -       | PostgreSQL connection string  |
| JWT_SECRET        | Yes      | -       | Secret for signing JWT tokens |
| SERVER_ADDR       | No       | :6380   | TCP address for cache server  |
| API_ADDR          | No       | :8080   | HTTP address for REST API     |
| SNAPSHOT_DIR      | No       | ./data  | Directory for snapshots       |
| STRIPE_SECRET_KEY | No       | -       | Stripe API key                |
| SENTRY_DSN        | No       | -       | Sentry error tracking DSN     |
| LOG_LEVEL         | No       | info    | debug, info, warn, error      |
| LOG_FORMAT        | No       | text    | text or json                  |
```

**Testing strategy:**

- API docs validated against actual endpoints
- Code samples tested for accuracy
- Links and cross-references verified
- Docs reviewed by someone unfamiliar with the project

**Success criteria:**

- New user can go from zero to first API call in <10 minutes
- All endpoints documented with request/response examples
- Runbooks cover all common operational scenarios
- Architecture decisions are recorded and justified

**Time estimate:** 1.5 weeks

---

### Step 26: Monitoring & Alerting

**What we'll do:**

1. Set up Grafana dashboards for system metrics
2. Configure Prometheus alerting rules
3. Build PagerDuty/Slack integration for critical alerts
4. Create SLA monitoring dashboard
5. Implement health check aggregation
6. Build status page for customers

**Why this matters:**
Monitoring tells you about problems before your users complain about them. Alerting wakes you up when something is broken. SLA dashboards prove your reliability to customers. A status page builds trust and reduces support load during incidents.

**Detailed implementation:**

**Prometheus alerting rules:**

```yaml
# File: deployments/monitoring/alerts.yml

groups:
  - name: bytejar-alerts
    rules:
      - alert: HighErrorRate
        expr: |
          sum(rate(redis_operations_total{error="true"}[5m]))
          / sum(rate(redis_operations_total[5m])) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Error rate above 5% for 5 minutes"

      - alert: HighLatency
        expr: |
          histogram_quantile(0.95,
            rate(redis_latency_bucket[5m])) > 0.01
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "P95 latency above 10ms for 10 minutes"

      - alert: MemoryQuotaNearLimit
        expr: |
          redis_memory_bytes / redis_memory_quota_bytes > 0.9
        for: 15m
        labels:
          severity: warning
        annotations:
          summary: "Tenant {{ $labels.tenant }} at 90% memory quota"

      - alert: ServerDown
        expr: up{job="bytejar-server"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "ByteJar server instance down"
```

**Grafana dashboard panels:**

| Panel              | Metric                                        | Type        |
| ------------------ | --------------------------------------------- | ----------- |
| Operations/sec     | `rate(redis_operations_total[1m])`            | Time series |
| P95 Latency        | `histogram_quantile(0.95, ...)`               | Time series |
| Memory Usage       | `redis_memory_bytes`                          | Gauge       |
| Active Connections | `redis_connections_active`                    | Stat        |
| Error Rate         | `redis_errors_total / redis_operations_total` | Gauge       |
| Top Tenants by Ops | `topk(10, rate(redis_operations_total[5m]))`  | Bar chart   |

**Testing strategy:**

- Fire test alerts and verify routing
- Simulate high-error scenarios and verify alerting triggers
- Load test monitoring pipeline (100K metrics/min)
- Validate dashboard accuracy against known data

**Success criteria:**

- Alerts fire within 5 minutes of threshold breach
- Dashboards load in <3 seconds
- Zero false positives in alerting rules
- Status page updates automatically during incidents

**Time estimate:** 1 week

---

### Step 27: Backup & Disaster Recovery

**What we'll do:**

1. Implement automated daily backups of PostgreSQL
2. Build snapshot backup rotation (keep last 7 daily, 4 weekly, 12 monthly)
3. Create disaster recovery playbook
4. Implement cross-region backup replication
5. Build point-in-time recovery (PITR) for PostgreSQL
6. Test recovery procedures regularly

**Why this matters:**
Data loss is catastrophic for a SaaS business. Backups are your insurance policy. But backups are worthless if you can't restore from them—tested disaster recovery procedures are just as important as the backups themselves. Regulatory compliance (SOC2, GDPR) also requires documented backup procedures.

**Detailed implementation:**

**File: `scripts/backup.sh`**

```bash
#!/bin/bash
set -euo pipefail

# Configuration
BACKUP_DIR="/var/backups/bytejar"
S3_BUCKET="s3://bytejar-backups"
RETENTION_DAILY=7
RETENTION_WEEKLY=4
RETENTION_MONTHLY=12
DATE=$(date +%Y-%m-%d_%H%M%S)
DAY_OF_WEEK=$(date +%u)
DAY_OF_MONTH=$(date +%d)

# 1. PostgreSQL backup
echo "==> Backing up PostgreSQL..."
pg_dump "$DATABASE_URL" | gzip > "${BACKUP_DIR}/pg_${DATE}.sql.gz"

# 2. Snapshot files backup
echo "==> Backing up snapshots..."
tar czf "${BACKUP_DIR}/snapshots_${DATE}.tar.gz" \
    -C /var/lib/bytejar snapshots/

# 3. Upload to S3
echo "==> Uploading to S3..."
aws s3 cp "${BACKUP_DIR}/pg_${DATE}.sql.gz" \
    "${S3_BUCKET}/daily/pg_${DATE}.sql.gz"
aws s3 cp "${BACKUP_DIR}/snapshots_${DATE}.tar.gz" \
    "${S3_BUCKET}/daily/snapshots_${DATE}.tar.gz"

# Weekly backup (on Sundays)
if [ "$DAY_OF_WEEK" -eq 7 ]; then
    aws s3 cp "${BACKUP_DIR}/pg_${DATE}.sql.gz" \
        "${S3_BUCKET}/weekly/pg_${DATE}.sql.gz"
fi

# Monthly backup (on 1st of month)
if [ "$DAY_OF_MONTH" -eq "01" ]; then
    aws s3 cp "${BACKUP_DIR}/pg_${DATE}.sql.gz" \
        "${S3_BUCKET}/monthly/pg_${DATE}.sql.gz"
fi

# 4. Cleanup old local backups
find "${BACKUP_DIR}" -name "*.gz" -mtime +7 -delete

# 5. Cleanup old S3 backups
aws s3 ls "${S3_BUCKET}/daily/" | while read -r line; do
    file_date=$(echo "$line" | awk '{print $1}')
    if [[ $(date -d "$file_date" +%s) -lt $(date -d "-${RETENTION_DAILY} days" +%s) ]]; then
        file_name=$(echo "$line" | awk '{print $4}')
        aws s3 rm "${S3_BUCKET}/daily/${file_name}"
    fi
done

echo "==> Backup complete: ${DATE}"
```

**Disaster recovery runbook:**

```markdown
## Disaster Recovery Procedures

### Scenario 1: Single Tenant Data Loss

1. Identify the affected tenant: `bytejar tenant info <tenant-id>`
2. Find the latest snapshot: `ls /var/lib/bytejar/snapshots/<tenant-id>/`
3. Restore from snapshot: `bytejar admin restore <tenant-id> <snapshot-path>`
4. Verify integrity: `bytejar admin verify <tenant-id>`

### Scenario 2: Complete Database Loss

1. Provision new PostgreSQL instance
2. Download latest backup: `aws s3 cp s3://bytejar-backups/daily/pg_latest.sql.gz .`
3. Restore: `gunzip -c pg_latest.sql.gz | psql $NEW_DATABASE_URL`
4. Update DATABASE_URL in config/secrets
5. Restart all services: `kubectl rollout restart deployment -n bytejar`
6. Verify all tenants: `bytejar admin health-check --all`

### Scenario 3: Complete Cluster Failure

1. Follow Scenario 2 for database
2. Restore snapshots from S3: `aws s3 sync s3://bytejar-backups/snapshots/ /data/`
3. Deploy services to new cluster
4. Verify end-to-end: send test commands to each tenant
5. Update DNS to point to new cluster
```

**Testing strategy:**

- Monthly restore drills from backups
- Test backup integrity (download and verify checksums)
- Time the full recovery procedure (target: <1 hour)
- Test cross-region failover

**Success criteria:**

- Automated backups run daily without failures
- Recovery Point Objective (RPO): <24 hours
- Recovery Time Objective (RTO): <1 hour
- Backup integrity verified weekly

**Time estimate:** 1 week

---

### Step 28: Launch Checklist & Production Go-Live

**What we'll do:**

1. Complete pre-launch security review
2. Run full load test at expected production scale
3. Set up production environment with all services
4. Configure DNS and SSL certificates
5. Enable monitoring and alerting
6. Prepare rollback plan
7. Communicate launch to stakeholders

**Why this matters:**
A bad launch can kill a product. This checklist ensures nothing is missed. Each item is a potential point of failure that, if overlooked, could cause downtime, data loss, or security breaches. A successful launch builds momentum and confidence.

**Pre-launch checklist:**

```markdown
## 🚀 ByteJar Launch Checklist

### Security

- [ ] All secrets rotated from development values
- [ ] TLS configured and tested (SSL Labs A+ rating)
- [ ] OWASP ZAP scan completed with zero critical findings
- [ ] Database credentials use least-privilege accounts
- [ ] JWT secret is cryptographically random (≥64 bytes)
- [ ] Stripe webhook secret configured
- [ ] Rate limiting enabled on all public endpoints
- [ ] CORS configured for production domains only

### Infrastructure

- [ ] Production PostgreSQL with automated backups
- [ ] Kubernetes cluster sized for expected load
- [ ] HPA configured on API deployments
- [ ] PersistentVolumes provisioned for snapshot data
- [ ] Ingress with TLS termination working
- [ ] DNS records configured (A, CNAME)
- [ ] CDN configured for web dashboard

### Monitoring

- [ ] Prometheus scraping all services
- [ ] Grafana dashboards deployed
- [ ] Alert rules configured and tested
- [ ] PagerDuty/Slack integration working
- [ ] Status page live and monitoring configured
- [ ] Log aggregation pipeline functional

### Data

- [ ] All migrations applied to production database
- [ ] Default plans seeded (Free, Pro, Enterprise)
- [ ] Backup schedule verified (daily, off-site)
- [ ] Disaster recovery plan tested
- [ ] Data retention policies configured

### Application

- [ ] All CI/CD tests passing on main branch
- [ ] Docker images built and tagged for production
- [ ] Feature flags configured
- [ ] Error tracking (Sentry) configured
- [ ] API rate limiting thresholds set
- [ ] Graceful shutdown tested

### Business

- [ ] Stripe products and prices configured
- [ ] Webhook endpoints registered
- [ ] Terms of Service and Privacy Policy published
- [ ] Support email configured
- [ ] Documentation published and reviewed
- [ ] Domain registered and DNS propagated

### Go-Live Steps

1. → Deploy database migrations
2. → Deploy server instances (2 replicas)
3. → Deploy API instances (3 replicas)
4. → Deploy web dashboard
5. → Run smoke tests against production
6. → Enable monitoring and alerting
7. → Switch DNS to production
8. → Verify SSL certificate
9. → Create first test tenant and run operations
10. → 🎉 Announce launch!
```

**Rollback plan:**

```markdown
## Rollback Procedure

If critical issues discovered within 24 hours of launch:

1. Revert DNS to maintenance page
2. Capture logs and metrics for analysis
3. Revert Kubernetes deployments: `kubectl rollout undo deployment -n bytejar`
4. Notify affected users via email
5. Fix issues and re-deploy
6. Re-run launch checklist
```

**Success criteria:**

- All checklist items verified
- Smoke tests pass against production
- First real user can sign up and use the service
- No P0/P1 issues within 72 hours of launch

**Time estimate:** 1 week

---

## Project Timeline Summary

| Phase                      | Steps       | Duration    | Focus                                               |
| -------------------------- | ----------- | ----------- | --------------------------------------------------- |
| **Phase 1**: Foundation    | Steps 1-3   | Weeks 1-3   | Core data store, RESP protocol, persistence         |
| **Phase 2**: Multi-Tenancy | Steps 4-6   | Weeks 4-5   | Tenant isolation, auth, quotas                      |
| **Phase 3**: Observability | Steps 7-8   | Weeks 6-7   | Metrics collection, persistence                     |
| **Phase 4**: API & Web     | Steps 9-16  | Weeks 8-11  | REST API, middleware, auth, billing, dashboard, CLI |
| **Phase 5**: Deployment    | Steps 17-19 | Weeks 12-14 | Docker, CI/CD, Kubernetes                           |
| **Phase 6**: Hardening     | Steps 20-24 | Weeks 15-18 | Client lib, testing, security, performance, logging |
| **Phase 7**: Launch        | Steps 25-28 | Weeks 19-22 | Docs, monitoring, backups, go-live                  |

**Total estimated timeline:** 22 weeks (~5.5 months)

---

## Key Technology Decisions

| Decision       | Choice                    | Why                                        |
| -------------- | ------------------------- | ------------------------------------------ |
| Language       | Go                        | Performance, concurrency, single binary    |
| Protocol       | RESP                      | Redis client compatibility                 |
| Database       | PostgreSQL (pgx/v5)       | Relational data, JSON support, reliability |
| Query Gen      | sqlc                      | Type-safe, compile-time SQL verification   |
| Frontend       | React + Vite + TypeScript | Modern, fast build, type safety            |
| Styling        | Tailwind CSS              | Rapid UI development                       |
| Billing        | Stripe                    | Industry standard, webhook-driven          |
| Containers     | Docker + Kubernetes       | Standard deployment, auto-scaling          |
| Monitoring     | Prometheus + Grafana      | Open source, battle-tested                 |
| Logging        | slog (structured)         | Built-in Go 1.21+, JSON output             |
| Error Tracking | Sentry                    | Automatic grouping, stack traces           |
| CI/CD          | GitHub Actions            | Integrated, free for open source           |

---

_This implementation guide was built for the **ByteJar** (go-cache) project. Each step is designed to be completed incrementally with working software at every milestone. Start with Phase 1 and build progressively—don't try to implement everything at once._


<!-- bjar_33389aace64a6be3724cadf063f4f74a7ed62769d2250a3d6708a74e0d69d057 -->