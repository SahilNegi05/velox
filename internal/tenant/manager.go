// manager.go owns the in-memory lifecycle of all tenants.
//
// Responsibilities:
//   - Keep a map of live Tenant instances (tenantID -> *Tenant).
//   - Lazy-load tenants from the registry on first access (double-checked locking).
//   - Apply lifecycle transitions: Create → Active → Suspended → Deleted.
//   - Delegate all persistent metadata changes to TenantRegistry.
//
// Step-4 implementation guide — work through the TODOs top-to-bottom.
// Do not move to the next TODO until the current one compiles and its unit
// test passes.
package tenant

import (
	"ByteJar/internal/store"
	"crypto/rand"
	"encoding/hex"
	"log"
	"os"
	"path/filepath"
	"sync"
	"time"

	"golang.org/x/time/rate"
)

// MetricsRecorder is the subset of *metrics.MetricsCollector needed by the
// TenantManager to instrument tenant stores. Using an interface avoids an
// import cycle (metrics → store → tenant).
type MetricsRecorder interface {
	store.MetricsRecorder
}

// ---------------------------------------------------------------------------
// TenantManager
// ---------------------------------------------------------------------------

// TenantManager is the single source of truth for live tenant state.
// It is safe for concurrent use; all map access is guarded by mu.
type TenantManager struct {
	mu          sync.RWMutex
	tenants     map[string]*Tenant // tenantID -> *Tenant (in-memory cache)
	registry    *TenantRegistry
	snapshotDir string
	// snapshotEncKey is optional 32-byte key for encrypting per-tenant snapshots at rest.
	snapshotEncKey []byte
	metrics        MetricsRecorder // optional; nil = no instrumentation

	opLimiters sync.Map // tenantID -> *rate.Limiter (approximate max_ops_per_sec)
}

// NewTenantManager constructs a TenantManager backed by the given registry.
//
//	seed tm.tenants with the returned map so hot tenants are
//	pre-warmed at startup (optional optimisation).
func NewTenantManager(registry *TenantRegistry) *TenantManager {
	return &TenantManager{
		tenants:  make(map[string]*Tenant),
		registry: registry,
	}
}

// SetMetrics attaches a MetricsRecorder to the TenantManager.
// Must be called before Warmup() so stores get instrumented at pre-warm time.
func (tm *TenantManager) SetMetrics(m MetricsRecorder) {
	tm.metrics = m
}

// SetSnapshotDir sets the on-disk directory for per-tenant snapshot files.
func (tm *TenantManager) SetSnapshotDir(dir string) {
	tm.snapshotDir = dir
}

// SetSnapshotEncryptionKey configures at-rest snapshot encryption (32-byte key).
func (tm *TenantManager) SetSnapshotEncryptionKey(key []byte) {
	if len(key) == 32 {
		tm.snapshotEncKey = append([]byte(nil), key...)
	} else {
		tm.snapshotEncKey = nil
	}
}

// AllowOp enforces a per-tenant token bucket using Quota.MaxOpsPerSec (best-effort, in-process).
func (tm *TenantManager) AllowOp(tenantID string, maxPerSec int) bool {
	if maxPerSec <= 0 {
		return true
	}
	burst := maxPerSec
	if burst > 200 {
		burst = 200
	}
	if burst < 1 {
		burst = 1
	}
	v, _ := tm.opLimiters.LoadOrStore(tenantID, rate.NewLimiter(rate.Limit(float64(maxPerSec)), burst))
	return v.(*rate.Limiter).Allow()
}

// Warmup pre-warms all active tenants from the registry into memory.
// Call this after SetMetrics so every store gets instrumented.
func (tm *TenantManager) Warmup() {
	all, err := tm.registry.LoadAll()
	if err != nil {
		log.Printf("[TenantManager] LoadAll warning: %v", err)
		return
	}
	// LoadAll only fetches metadata — attach a fresh store + metrics to each.
	for _, t := range all {
		tm.attachStore(t)
	}
	tm.mu.Lock()
	tm.tenants = all
	tm.mu.Unlock()
	log.Printf("[TenantManager] pre-warmed %d tenants", len(all))
}

// attachStore creates a fresh store for t, wires metrics, and restores a
// snapshot if one exists. Shared by Warmup, loadTenant, and CreateTenant.
func (tm *TenantManager) attachStore(t *Tenant) {
	s := store.NewStore()
	if tm.metrics != nil {
		s.SetMetrics(t.ID, tm.metrics)
	}
	if tm.snapshotDir != "" {
		snapshotPath := filepath.Join(tm.snapshotDir, t.ID)
		s.SetSnapshotPath(snapshotPath)
		s.SetSnapshotEncryptionKey(tm.snapshotEncKey)
		if err := s.Load(snapshotPath); err != nil {
			log.Printf("[TenantManager] no snapshot for %s: %v", t.ID, err)
		}
	}
	t.Store = s
}

// ---------------------------------------------------------------------------
// Read operations
// ---------------------------------------------------------------------------

// GetTenant returns the Tenant for the given ID.
// It uses double-checked locking: try a cheap read-lock first, upgrade to
// write-lock only when the tenant must be loaded from the registry.
//
//	release the lock and return immediately.
//
//
//	On error return nil, err.
func (tm *TenantManager) GetTenant(id string) (*Tenant, error) {
	// Step-4-1: Cheap read-lock path — return immediately if already loaded.
	tm.mu.RLock()
	if tenant, ok := tm.tenants[id]; ok {
		tm.mu.RUnlock()
		return tenant, nil
	}
	tm.mu.RUnlock()

	// Step-4-2/3: Upgrade to write-lock; re-check (TOCTOU guard).
	tm.mu.Lock()
	defer tm.mu.Unlock()
	if tenant, ok := tm.tenants[id]; ok {
		return tenant, nil
	}

	// Step-4-4: Not in map — load from registry.
	tenant, err := tm.loadTenant(id)
	if err != nil {
		return nil, err
	}

	// Step-4-5: Cache in map for subsequent calls.
	tm.tenants[id] = tenant
	return tenant, nil
}

// ListTenants returns a snapshot of all currently-loaded tenants.
//
//	slice; release the lock; return the slice.
//	Do NOT hold the lock while the caller iterates.
func (tm *TenantManager) ListTenants() []*Tenant {
	tm.mu.RLock()
	defer tm.mu.RUnlock()
	tenants := make([]*Tenant, len(tm.tenants))
	i := 0
	for _, tenant := range tm.tenants {
		tenants[i] = tenant
		i++
	}
	return tenants
}

// ---------------------------------------------------------------------------
// Mutating operations
// ---------------------------------------------------------------------------

// CreateTenant provisions a new tenant with its own isolated store.
//
//	Return ErrTenantAlreadyExists if it is.
//
//
//	the caller-supplied id — decide and document the policy).
//
//
//	CreatedAt = time.Now(), zero Stats).
//
//
//	Roll back (don't add to map) if Save returns an error.
func (tm *TenantManager) CreateTenant(userID, name string, plan *Plan) (*Tenant, error) {
	// Step-4-1: Check registry — if a tenant row already exists for this userID, reject.
	// (The in-memory map is keyed by generated tenant ID, not userID, so the
	// authoritative duplicate check must go to the DB.)
	if _, err := tm.registry.Load(userID); err == nil {
		return nil, ErrTenantAlreadyExists
	}

	// Step-4-2: Generate a unique tenant ID.
	newKey, err := generateTenantID()
	if err != nil {
		return nil, err
	}

	// Step-4-3: Initialise a fresh isolated store (with metrics if configured).
	s := store.NewStore()
	if tm.metrics != nil {
		s.SetMetrics(newKey, tm.metrics)
	}

	// Step-4-4: Build the Tenant value.
	var quota *Quota
	if plan != nil {
		quota = plan.Quota
	}
	tenant := &Tenant{
		ID:        newKey,
		Store:     s,
		Quota:     quota,
		Stats:     &Stats{},
		Status:    StatusActive,
		CreatedAt: time.Now(),
	}

	// Step-4-5: Persist first — only add to map if Save succeeds.
	if err := tm.registry.Save(tenant); err != nil {
		return nil, err
	}

	// Step-4-6: Acquire write-lock only for the map mutation (not during I/O).
	tm.mu.Lock()
	tm.tenants[newKey] = tenant
	tm.mu.Unlock()

	// Step-4-7: Return.
	return tenant, nil
}

// SuspendTenant transitions a tenant to StatusSuspended, blocking new ops.
func (tm *TenantManager) SuspendTenant(id, reason string) error {
	// Step-4-1: Use GetTenant for lazy-loading — works even if tenant was evicted from map.
	tenant, err := tm.GetTenant(id)
	if err != nil {
		return err
	}
	// Step-4-2/3: Update fields.
	tenant.Status = StatusSuspended
	tenant.SuspendReason = reason
	// Step-4-4: Drain active connections.
	tenant.CloseAllConnections()
	// Step-4-5: Persist.
	return tm.registry.Save(tenant)
}

// DeleteTenant permanently removes a tenant (soft-delete in DB, hard eviction
// from memory and disk).
//
//	os.RemoveAll(filepath.Join(snapshotDir, id))
func (tm *TenantManager) DeleteTenant(id string) error {
	// Step-4-1: Use GetTenant for lazy-loading.
	tenant, err := tm.GetTenant(id)
	if err != nil {
		return err
	}
	// Step-4-2: Mark as deleted.
	now := time.Now()
	tenant.Status = StatusDeleted
	tenant.DeletedAt = &now
	tenant.CloseAllConnections()
	// Step-4-3: Persist soft-delete.
	if err := tm.registry.Save(tenant); err != nil {
		return err
	}
	// Step-4-4: Remove snapshot files from disk.
	if tm.snapshotDir != "" {
		snapshotPath := filepath.Join(tm.snapshotDir, id)
		if err := os.RemoveAll(snapshotPath); err != nil {
			log.Printf("[DeleteTenant] failed to remove snapshot for %s: %v", id, err)
		}
	}
	// Step-4-5: Evict from in-memory map under write-lock.
	tm.mu.Lock()
	delete(tm.tenants, id)
	tm.mu.Unlock()
	return nil
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

// loadTenant fetches tenant metadata from the registry and hydrates a *Tenant
// with a fresh store.Store.  It does NOT add the result to tm.tenants —
// callers are responsible for that under the appropriate lock.
//
//	Propagate ErrTenantNotFound / other errors.
//
//
//	Set the snapshot path: tenant.Store.SetSnapshotPath(...)
//
//
//	(store.Load); log a warning on failure but do not abort.
func (tm *TenantManager) loadTenant(id string) (*Tenant, error) {
	// Step-4-1: Fetch metadata from the registry (the source of truth for tenants
	// that are not currently in the in-memory map).
	tenant, err := tm.registry.Load(id)
	if err != nil {
		return nil, err // propagates ErrTenantNotFound
	}
	// Step-4-2: Attach a fresh store (with metrics) and configure snapshot path.
	tm.attachStore(tenant)
	// Step-4-4: Return the fully-hydrated tenant.
	return tenant, nil
}

// generateTenantID returns a globally unique tenant identifier.
//
//	as hex or base64url.  Alternatively use a UUID library.
//	Prefix with "t_" for readability (e.g. "t_a3f9...").
func generateTenantID() (string, error) {
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return "t_" + hex.EncodeToString(buf), nil
}

// ---------------------------------------------------------------------------
// Tenant struct & associated types
// (Kept here for now; move to types.go once the file grows large.)
// ---------------------------------------------------------------------------

// Tenant holds everything related to one customer's isolated cache namespace.
type Tenant struct {
	ID            string
	Store         *store.Store
	Value         *store.Value
	Quota         *Quota
	Stats         *Stats
	CreatedAt     time.Time
	Status        TenantStatus // active | suspended | deleted
	SuspendReason string       // populated when Status == StatusSuspended
	DeletedAt     *time.Time   // populated when Status == StatusDeleted
	Config        *TenantConfig

	// connsMu guards the conns slice.
	// Step-5 will call RegisterConn(done) to add each accepted connection.
	connsMu sync.Mutex
	conns   []chan struct{} // each entry is a per-connection "done" channel
}

// RegisterConn registers a per-connection done channel so that
// CloseAllConnections can signal it to shut down.
// Called by the connection handler in Step 5.
func (t *Tenant) RegisterConn(done chan struct{}) {
	t.connsMu.Lock()
	t.conns = append(t.conns, done)
	t.connsMu.Unlock()
}

// CloseAllConnections signals every registered connection to stop
// and waits for the slice to drain. Safe to call from any goroutine.
func (t *Tenant) CloseAllConnections() {
	t.connsMu.Lock()
	conns := t.conns
	t.conns = nil // reset so new conns aren't closed again later
	t.connsMu.Unlock()

	for _, done := range conns {
		select {
		case <-done:
			// already closed
		default:
			close(done)
		}
	}
}

// Quota defines the resource ceiling for a single tenant.
type Quota struct {
	MaxMemory      int64 // bytes
	MaxKeys        int64
	MaxConnections int
	MaxOpsPerSec   int
}

// Stats tracks real-time resource consumption.
//
//	(atomic.Int64, atomic.Int32) so updates are lock-free.
type Stats struct {
	CurrentMemory      int64
	CurrentKeys        int64
	CurrentConnections int32 // updated atomically
	TotalOps           int64 // updated atomically
}

// TenantConfig holds per-tenant feature flags and tuning knobs.
type TenantConfig struct {
	EnabledCommands   []string // nil = all commands allowed
	PersistenceMode   string   // "snapshot" | "aof" | "none"
	SnapshotInterval  time.Duration
	MaxCommandSize    int // bytes; 0 = unlimited
	EnableCompression bool
}

// TODO(step-12): Implement ChangePlan(tenantID, newPlanID) method.
//
// Best Practices:
// - Verify if a downgrade request breaches current operational limits (e.g. CurrentMemory vs Plan.MaxMemory).
// - Execute a synchronous persistence save via registry to establish source-of-truth mapping immediately.
// - Push new quota specifications to in-memory Tenant structs without requiring restarts.

// Plan bundles a Quota for use during tenant creation.
type Plan struct {
	Name  string
	Quota *Quota
}
