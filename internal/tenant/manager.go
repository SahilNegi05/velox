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
	"sync"
	"time"
)

// ---------------------------------------------------------------------------
// TenantManager
// ---------------------------------------------------------------------------

// TenantManager is the single source of truth for live tenant state.
// It is safe for concurrent use; all map access is guarded by mu.
type TenantManager struct {
	mu       sync.RWMutex
	tenants  map[string]*Tenant // tenantID -> *Tenant (in-memory cache)
	registry *TenantRegistry    // persistent metadata store (PostgreSQL)
}

// NewTenantManager constructs a TenantManager backed by the given registry.
//
// TODO(step-4): After constructing the manager, call registry.LoadAll() and
//
//	seed tm.tenants with the returned map so hot tenants are
//	pre-warmed at startup (optional optimisation).
func NewTenantManager(registry *TenantRegistry) *TenantManager {
	return &TenantManager{
		tenants:  make(map[string]*Tenant),
		registry: registry,
	}
}

// ---------------------------------------------------------------------------
// Read operations
// ---------------------------------------------------------------------------

// GetTenant returns the Tenant for the given ID.
// It uses double-checked locking: try a cheap read-lock first, upgrade to
// write-lock only when the tenant must be loaded from the registry.
//
// TODO(step-4-1): Acquire tm.mu.RLock(); check tm.tenants[id]; if found,
//
//	release the lock and return immediately.
//
// TODO(step-4-2): Release read-lock, acquire write-lock (tm.mu.Lock()).
// TODO(step-4-3): Re-check tm.tenants[id] under write-lock (TOCTOU guard).
// TODO(step-4-4): If still missing, call tm.loadTenant(id).
//
//	On error return nil, err.
//
// TODO(step-4-5): Store the loaded tenant in tm.tenants[id].
// TODO(step-4-6): Return the tenant.
func (tm *TenantManager) GetTenant(id string) (*Tenant, error) {
	// TODO(step-4-1 → step-4-6): implement lazy loading (see above)
	return nil, ErrTenantNotFound
}

// ListTenants returns a snapshot of all currently-loaded tenants.
//
// TODO(step-4): Acquire tm.mu.RLock(); collect tm.tenants values into a
//
//	slice; release the lock; return the slice.
//	Do NOT hold the lock while the caller iterates.
func (tm *TenantManager) ListTenants() []*Tenant {
	// TODO(step-4): implement
	return nil
}

// ---------------------------------------------------------------------------
// Mutating operations
// ---------------------------------------------------------------------------

// CreateTenant provisions a new tenant with its own isolated store.
//
// TODO(step-4-1): Check both tm.tenants and tm.registry that id is not taken.
//
//	Return ErrTenantAlreadyExists if it is.
//
// TODO(step-4-2): Call generateTenantID() to produce a unique ID (or accept
//
//	the caller-supplied id — decide and document the policy).
//
// TODO(step-4-3): Initialise a fresh store.Store via store.NewStore().
// TODO(step-4-4): Build the *Tenant value (Status = StatusActive,
//
//	CreatedAt = time.Now(), zero Stats).
//
// TODO(step-4-5): Persist metadata via tm.registry.Save(tenant).
//
//	Roll back (don't add to map) if Save returns an error.
//
// TODO(step-4-6): Acquire write-lock; add tenant to tm.tenants; release lock.
// TODO(step-4-7): Return the new *Tenant, nil.
func (tm *TenantManager) CreateTenant(userID, name string, plan *Plan) (*Tenant, error) {
	// TODO(step-4-1 → step-4-7): implement
	return nil, nil
}

// SuspendTenant transitions a tenant to StatusSuspended, blocking new ops.
//
// TODO(step-4-1): Call tm.GetTenant(id); return error if not found.
// TODO(step-4-2): Set tenant.Status = StatusSuspended.
// TODO(step-4-3): Record the reason in tenant.SuspendReason.
// TODO(step-4-4): Call tenant.CloseAllConnections() to drain active conns.
// TODO(step-4-5): Persist the state change via tm.registry.Save(tenant).
func (tm *TenantManager) SuspendTenant(id, reason string) error {
	// TODO(step-4-1 → step-4-5): implement
	return nil
}

// DeleteTenant permanently removes a tenant (soft-delete in DB, hard eviction
// from memory and disk).
//
// TODO(step-4-1): Call tm.GetTenant(id); return error if not found.
// TODO(step-4-2): Set tenant.Status = StatusDeleted, tenant.DeletedAt = time.Now().
// TODO(step-4-3): Persist the soft-delete via tm.registry.Save(tenant).
// TODO(step-4-4): Remove snapshot files:
//
//	os.RemoveAll(filepath.Join(snapshotDir, id))
//
// TODO(step-4-5): Acquire write-lock; delete(tm.tenants, id); release lock.
func (tm *TenantManager) DeleteTenant(id string) error {
	// TODO(step-4-1 → step-4-5): implement
	return nil
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

// loadTenant fetches tenant metadata from the registry and hydrates a *Tenant
// with a fresh store.Store.  It does NOT add the result to tm.tenants —
// callers are responsible for that under the appropriate lock.
//
// TODO(step-4-1): Call tm.registry.Load(id).
//
//	Propagate ErrTenantNotFound / other errors.
//
// TODO(step-4-2): Initialise tenant.Store = store.NewStore().
//
//	Set the snapshot path: tenant.Store.SetSnapshotPath(...)
//
// TODO(step-4-3): Attempt to load a persisted snapshot for this tenant
//
//	(store.Load); log a warning on failure but do not abort.
//
// TODO(step-4-4): Return the hydrated *Tenant.
func (tm *TenantManager) loadTenant(id string) (*Tenant, error) {
	// TODO(step-4-1 → step-4-4): implement
	return nil, ErrTenantNotFound
}

// generateTenantID returns a globally unique tenant identifier.
//
// TODO(step-4): Use crypto/rand to generate 16 random bytes, then encode
//
//	as hex or base64url.  Alternatively use a UUID library.
//	Prefix with "t_" for readability (e.g. "t_a3f9...").
func generateTenantID() string {
	// TODO(step-4): implement
	return ""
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
}

// CloseAllConnections drains all open connections for this tenant.
//
// TODO(step-5): Implement once connection tracking is added in Step 5.
//
//	For now this is a no-op stub so the rest of the code compiles.
func (t *Tenant) CloseAllConnections() {}

// Quota defines the resource ceiling for a single tenant.
type Quota struct {
	MaxMemory      int64 // bytes
	MaxKeys        int64
	MaxConnections int
	MaxOpsPerSec   int
}

// Stats tracks real-time resource consumption.
//
// TODO(step-4): Replace int64/int32 fields with sync/atomic types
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

// Plan bundles a Quota for use during tenant creation.
type Plan struct {
	Name  string
	Quota *Quota
}
