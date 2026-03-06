// quota.go enforces per-tenant resource limits on every write operation.
//
// Responsibilities:
//   - Intercept Set / Del calls before they reach the raw store.
//   - Track CurrentMemory and CurrentKeys in real time.
//   - Return ErrQuotaExceeded before any write that would breach a limit.
//
// Step-4 implementation guide:
//  1. Implement Set  — enforces memory + key quota, updates Stats.
//  2. Implement Del  — reclaims memory + key count atomically.
//  3. Implement CheckMemoryQuota — pure predicate for pre-flight checks.
//  4. Wire GetKeySize into store.go (see that file's TODO).
//
// Concurrency note:
//
//	Stats fields (CurrentMemory, CurrentKeys, CurrentConnections, TotalOps)
//	must be updated with sync/atomic operations, NOT under a mutex.
//	Replace the plain int64 fields in Stats with atomic.Int64 / atomic.Int32
//	before implementing this file.
package tenant

import (
	"sync/atomic"

	"ByteJar/internal/store"
)

// ---------------------------------------------------------------------------
// Sentinel errors  (shared across the tenant package)
// ---------------------------------------------------------------------------

var (
	// ErrTenantNotFound is returned when a looked-up tenant does not exist.
	ErrTenantNotFound = tenantError("tenant not found")

	// ErrTenantAlreadyExists is returned when trying to create a duplicate tenant.
	ErrTenantAlreadyExists = tenantError("tenant already exists")

	// ErrTenantSuspended is returned when a suspended tenant attempts an operation.
	ErrTenantSuspended = tenantError("tenant is suspended")

	// ErrQuotaExceeded is returned when a write would breach a resource quota.
	ErrQuotaExceeded = tenantError("quota exceeded")
)

// tenantError is a simple string-based error type so sentinel values are
// comparable with == and errors.Is without importing errors.
type tenantError string

func (e tenantError) Error() string { return string(e) }

// ---------------------------------------------------------------------------
// TenantStatus
// ---------------------------------------------------------------------------

// TenantStatus represents the lifecycle state of a tenant.
type TenantStatus string

const (
	StatusActive    TenantStatus = "active"
	StatusSuspended TenantStatus = "suspended"
	StatusDeleted   TenantStatus = "deleted"
)

// ---------------------------------------------------------------------------
// Quota-enforced write operations
// ---------------------------------------------------------------------------

// Set stores a key-value pair in the tenant's store after checking that the
// operation will not breach memory or key-count quotas.
//
//
//	of the key (returns 0 if the key does not yet exist).
//
//
//	newSize := len(key) + len(value) + 16  // 16 = overhead estimate
//	delta   := newSize - oldSize
//
//
//	if atomic.LoadInt64(&t.Stats.CurrentMemory) + delta > t.Quota.MaxMemory {
//	    return ErrQuotaExceeded
//	}
//
//
//	if oldSize == 0 && atomic.LoadInt64(&t.Stats.CurrentKeys) >= t.Quota.MaxKeys {
//	    return ErrQuotaExceeded
//	}
//
//
//	Return the error immediately if the store write fails.
//
//
//	atomic.AddInt64(&t.Stats.CurrentMemory, delta)
//	if oldSize == 0 { atomic.AddInt64(&t.Stats.CurrentKeys, 1) }
//
func (t *Tenant) Set(key, value string) error {
	// step-4-1: get the current byte cost of the key (0 if it does not exist yet).
	oldSize := t.Store.GetKeySize(key)

	// step-4-2: compute the size of the incoming entry and the memory delta.
	newSize := len(key) + len(value) + 16 // 16 = per-entry overhead estimate
	delta := int64(newSize - oldSize)

	// step-4-3: memory quota check.
	if err := t.CheckMemoryQuota(delta); err != nil {
		return err
	}

	// step-4-4: key-count quota check (only relevant when adding a brand-new key).
	if oldSize == 0 && atomic.LoadInt64(&t.Stats.CurrentKeys) >= t.Quota.MaxKeys {
		return ErrQuotaExceeded
	}

	// step-4-5: forward the write to the underlying store.
	if err := t.Store.Set(key, store.NewValueString(value, 0), 0); err != nil {
		return err
	}

	// step-4-6: update stats atomically AFTER the successful write.
	atomic.AddInt64(&t.Stats.CurrentMemory, delta)
	if oldSize == 0 {
		atomic.AddInt64(&t.Stats.CurrentKeys, 1)
	}

	// step-4-7: success.
	return nil
}

// Del removes a key from the tenant's store and reclaims its quota allocation.
//
//
//	before deletion.  If size == 0 the key doesn't exist — return nil early.
//
//
//	return nil — nothing to reclaim.
//
//
//	atomic.AddInt64(&t.Stats.CurrentMemory, -int64(size))
//
//
//	atomic.AddInt64(&t.Stats.CurrentKeys, -1)
//
func (t *Tenant) Del(key string) error {
	size := t.Store.GetKeySize(key)
	if size == 0 {
		return nil
	}
	if !t.Store.Del(key) {
		return nil
	}
	atomic.AddInt64(&t.Stats.CurrentMemory, -int64(size))
	atomic.AddInt64(&t.Stats.CurrentKeys, -1)
	return nil
}

// CheckMemoryQuota is a pure predicate: it returns ErrQuotaExceeded if adding
// delta bytes would push CurrentMemory over MaxMemory, and nil otherwise.
// It does NOT modify any state — safe to call from concurrent goroutines.
//
//
//	if atomic.LoadInt64(&t.Stats.CurrentMemory)+delta > t.Quota.MaxMemory {
//	    return ErrQuotaExceeded
//	}
//	return nil
func (t *Tenant) CheckMemoryQuota(delta int64) error {
	if atomic.LoadInt64(&t.Stats.CurrentMemory)+delta > t.Quota.MaxMemory {
		return ErrQuotaExceeded
	}
	return nil
}
