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
}

type TenantMetrics struct {
    // Operation counters
    TotalOps      atomic.Int64
    GetOps        atomic.Int64
    SetOps        atomic.Int64
    DelOps        atomic.Int64
    ErrorOps      atomic.Int64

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

    // Increment counters
    m.TotalOps.Add(1)

    switch op {
    case OpGet:
        m.GetOps.Add(1)
    case OpSet:
        m.SetOps.Add(1)
    case OpDel:
        m.DelOps.Add(1)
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
    target := int64(float64(total) * p)

    cumulative := int64(0)
    for i, bucket := range h.buckets {
        cumulative += bucket.Load()
        if cumulative >= target {
            return latencyBucketBounds[i]
        }
    }

    return latencyBucketBounds[len(latencyBucketBounds)-1]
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
    return &TimeWindow{
        window: window,
        buckets: make([]Bucket, numBuckets),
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
    }

    bucket.ops++
    bucket.latencySum += duration.Microseconds()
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

    if !exists {
        return "", err
    }

    return value.Data.(string), nil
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

        // Latency histogram
        for i, bound := range latencyBucketBounds {
            fmt.Fprintf(w, "redis_latency_bucket{tenant=\"%s\",le=\"%d\"} %d\n",
                tenantID, bound.Milliseconds(), metrics.LatencyBuckets.buckets[i].Load())
        }

        // Memory usage
        fmt.Fprintf(w, "redis_memory_bytes{tenant=\"%s\"} %d\n",
            tenantID, metrics.CurrentMemory.Load())

        // Keys count
        fmt.Fprintf(w, "redis_keys_total{tenant=\"%s\"} %d\n",
            tenantID, metrics.CurrentKeys.Load())

        return true
    })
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

    // Log to analytics
    mc.analytics.Track(tenantID, "quota_upgrade", map[string]interface{}{
        "old_plan": oldPlan,
        "new_plan": newPlan,
        "timestamp": time.Now(),
    })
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

## Continue to Step 8?

This is getting quite long. Would you like me to continue with the remaining steps (8-28) in the same detail, or would you prefer:

1. Continue with all remaining steps in full detail
2. Provide a condensed version of the remaining steps
3. Focus on specific phases you're most interested in

Let me know how you'd like to proceed!
