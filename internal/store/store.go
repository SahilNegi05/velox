// store.go is the heart of the cache engine.
//
// It defines the Store struct — the single, central in-memory data structure
// that holds all key-value pairs. Access is made thread-safe with a
// sync.RWMutex that allows many concurrent readers but only one writer at a
// time.  Every other file in this package is an extension of this core struct.
//
// Core operations (Get, Set, Del, Exists, Keys) live here. Higher-level Redis
// command logic lives in commands.go, and persistence lives in persistence.go.
package store

import (
	"errors"
	"path/filepath"
	"sync"
	"time"
)

var (
	ErrKeyNotFound = errors.New("key not found")
	ErrWrongType   = errors.New("wrong type")
)

// ---------------------------------------------------------------------------
// MetricsRecorder interface
//
// Using an interface instead of a concrete *metrics.MetricsCollector means:
//  - tests can provide a no-op stub without importing the metrics package.
//  - the store package has zero dependency on the metrics package, preventing
//    an import cycle (metrics → store for MetricsStorage; store → metrics
//    for recording would be circular).
// ---------------------------------------------------------------------------

// MetricsRecorder is the subset of *metrics.MetricsCollector that the store needs.
// Wire the real collector at startup via Store.SetMetrics; leave nil for tests.
type MetricsRecorder interface {
	// RecordOperation records a single cache operation with its latency and any error.
	// opType must match the constants defined in the metrics package:
	//   0=OpGet, 1=OpSet, 2=OpDel, 3=OpExpire, 4=OpFlush
	RecordOperation(tenantID string, op int, duration time.Duration, err error)
	// IncrHit increments the cache-hit counter.
	IncrHit(tenantID string)
	// IncrMiss increments the cache-miss counter.
	IncrMiss(tenantID string)
	// AddMemory adjusts the CurrentMemory gauge by delta bytes (positive on Set, negative on Del).
	AddMemory(tenantID string, delta int64)
	// IncrKeys increments the CurrentKeys gauge (called when a brand-new key is written).
	IncrKeys(tenantID string)
	// DecrKeys decrements the CurrentKeys gauge (called when a key is deleted/expired).
	DecrKeys(tenantID string)
}

// Operation type constants — mirror metrics.Op* without importing that package.
const (
	opGet    = 0
	opSet    = 1
	opDel    = 2
	opExpire = 3
)

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

// Store is the core in-memory data structure.
// It is thread-safe using RWMutex.
type Store struct {
	// mu protects the data map from concurrent access.
	// RWMutex allows multiple readers or one writer.
	mu sync.RWMutex

	// data holds the key-value pairs.
	data map[string]*Value

	// dirtyKeys counts the number of modifications since the last snapshot.
	dirtyKeys int

	// snapshotPath is the path where the snapshot is saved.
	snapshotPath string

	// snapshotMasterKey is optional 32-byte AES key material for at-rest snapshot encryption.
	snapshotMasterKey []byte

	// tenantID identifies which tenant this Store belongs to.
	// Passed through to RecordOperation so metrics are per-tenant.
	tenantID string

	// metrics is the optional instrumentation backend.
	// Nil means no metrics are recorded (e.g. in unit tests).
	metrics MetricsRecorder

	// lazyDelete receives keys that were found expired during a read-lock
	// Get(). A background goroutine drains the channel and performs the
	// actual map delete + gauge update under a write lock.
	// Buffered to 256 so a burst of lazy deletes doesn't block readers.
	lazyDelete chan string
}

// NewStore initializes a new Store instance.
func NewStore() *Store {
	s := &Store{
		data:       make(map[string]*Value),
		lazyDelete: make(chan string, 256),
	}
	go s.runLazyDeleter()
	return s
}

// SetSnapshotPath sets the file path used by Save/Load.
func (s *Store) SetSnapshotPath(path string) {
	s.snapshotPath = path
}

// SetSnapshotEncryptionKey configures AES-256-GCM snapshot encryption (32-byte key).
// Pass nil or a non-32-byte slice to disable encryption for new writes (legacy/plain still loads).
func (s *Store) SetSnapshotEncryptionKey(key []byte) {
	if len(key) == 32 {
		s.snapshotMasterKey = append([]byte(nil), key...)
	} else {
		s.snapshotMasterKey = nil
	}
}

// SetMetrics attaches a MetricsRecorder and the owning tenant ID.
// Call this once after NewStore, before the store handles any traffic.
func (s *Store) SetMetrics(tenantID string, m MetricsRecorder) {
	s.tenantID = tenantID
	s.metrics = m
}

// ---------------------------------------------------------------------------
// Background lazy-deleter
//
// Get() holds only an RLock and cannot delete expired keys itself because
// sync.RWMutex does not support RLock→Lock upgrades. Instead it sends the
// key onto the lazyDelete channel; this goroutine drains that channel and
// performs the actual delete + gauge decrement under a write lock.
// ---------------------------------------------------------------------------

func (s *Store) runLazyDeleter() {
	for key := range s.lazyDelete {
		s.mu.Lock()
		val, ok := s.data[key]
		// Re-check: another goroutine may have already deleted or re-set the key.
		if ok && val.ExpiresAt != nil && val.ExpiresAt.Before(time.Now()) {
			delete(s.data, key)
			s.dirtyKeys++
			if s.metrics != nil {
				s.metrics.DecrKeys(s.tenantID)
				s.metrics.AddMemory(s.tenantID, -int64(len(key)+val.SizeBytes()))
			}
		}
		s.mu.Unlock()
	}
}

// ---------------------------------------------------------------------------
// Set
// ---------------------------------------------------------------------------

// Set stores a value for a given key with an optional TTL.
// It overwrites any existing value.
func (s *Store) Set(key string, value *Value, ttl time.Duration) error {
	start := time.Now() // measure before acquiring the lock so wait time is included

	if ttl > 0 {
		expiration := time.Now().Add(ttl)
		value.ExpiresAt = &expiration
	}

	s.mu.Lock()
	isNew := true
	var oldSize int64
	if existing, ok := s.data[key]; ok {
		isNew = false
		oldSize = int64(len(key) + existing.SizeBytes())
	}

	s.data[key] = value
	s.dirtyKeys++
	s.mu.Unlock()

	if s.metrics != nil {
		s.metrics.RecordOperation(s.tenantID, opSet, time.Since(start), nil)

		newSize := int64(len(key) + value.SizeBytes())
		s.metrics.AddMemory(s.tenantID, newSize-oldSize) // delta: net memory change
		if isNew {
			s.metrics.IncrKeys(s.tenantID)
		}
	}

	return nil
}

// ---------------------------------------------------------------------------
// Get
// ---------------------------------------------------------------------------

// Get retrieves a value by key.
// Returns the value and true if found and not expired.
// Expired keys are lazily scheduled for deletion via the lazyDelete channel.
func (s *Store) Get(key string) (*Value, bool) {
	start := time.Now()

	s.mu.RLock()
	value, found := s.data[key]
	s.mu.RUnlock()

	if !found {
		if s.metrics != nil {
			s.metrics.RecordOperation(s.tenantID, opGet, time.Since(start), ErrKeyNotFound)
			s.metrics.IncrMiss(s.tenantID)
		}
		return nil, false
	}

	if value.ExpiresAt != nil && value.ExpiresAt.Before(time.Now()) {
		// Passive expiry: key exists but TTL has elapsed.
		// Schedule lazy deletion; do NOT block the caller with a write lock here.
		select {
		case s.lazyDelete <- key:
		default:
			// Channel full — drop the request; the active expiry loop will catch it.
		}

		if s.metrics != nil {
			s.metrics.RecordOperation(s.tenantID, opGet, time.Since(start), ErrKeyNotFound)
			s.metrics.IncrMiss(s.tenantID)
		}
		return nil, false
	}

	if s.metrics != nil {
		s.metrics.RecordOperation(s.tenantID, opGet, time.Since(start), nil)
		s.metrics.IncrHit(s.tenantID)
	}
	return value, true
}

// ---------------------------------------------------------------------------
// Del
// ---------------------------------------------------------------------------

// Del removes a key from the store.
// Returns true if the key existed and was deleted.
func (s *Store) Del(key string) bool {
	start := time.Now()

	s.mu.Lock()
	existing, found := s.data[key]
	if !found {
		s.mu.Unlock()
		if s.metrics != nil {
			s.metrics.RecordOperation(s.tenantID, opDel, time.Since(start), ErrKeyNotFound)
		}
		return false
	}

	delete(s.data, key)
	s.dirtyKeys++
	size := int64(len(key) + existing.SizeBytes())
	s.mu.Unlock()

	if s.metrics != nil {
		s.metrics.RecordOperation(s.tenantID, opDel, time.Since(start), nil)
		s.metrics.DecrKeys(s.tenantID)
		s.metrics.AddMemory(s.tenantID, -size)
	}

	return true
}

// ---------------------------------------------------------------------------
// Exists
// ---------------------------------------------------------------------------

// Exists reports whether key exists and has not expired.
func (s *Store) Exists(key string) bool {
	_, found := s.Get(key)
	return found
}

// ---------------------------------------------------------------------------
// Keys — glob-pattern matching
// ---------------------------------------------------------------------------

// Keys returns all non-expired keys matching pattern using Redis-compatible
// glob syntax. Supported wildcards:
//
//   - — matches any sequence of characters (including empty)
//     ?  — matches exactly one character
//     [  — character class (delegated to filepath.Match)
//
// Pass "*" to list every live key (Redis default). Pattern matching is
// performed under a read-lock so the store is not blocked for longer than
// a full scan requires — avoid calling Keys in a hot path.
func (s *Store) Keys(pattern string) []string {
	s.mu.RLock()
	defer s.mu.RUnlock()

	now := time.Now()
	result := make([]string, 0)

	for key, value := range s.data {
		// Skip expired keys (passive expiry check).
		if value.ExpiresAt != nil && value.ExpiresAt.Before(now) {
			continue
		}

		// filepath.Match implements the same glob rules Redis uses for KEYS:
		//   * → any sequence, ? → one char, [abc] → character class.
		matched, err := filepath.Match(pattern, key)
		if err != nil {
			// Pattern is malformed — return no keys rather than panic.
			return nil
		}
		if matched {
			result = append(result, key)
		}
	}

	return result
}

// ---------------------------------------------------------------------------
// GetKeySize
// ---------------------------------------------------------------------------

// GetKeySize returns the byte cost of an existing key:
//
//	len(key) + value.SizeBytes()   (SizeBytes already includes 16-byte overhead)
//
// Returns 0 if the key does not exist or has already expired.
// Called by the tenant quota layer before every Set/Del to calculate the
// memory delta without modifying any state.
func (s *Store) GetKeySize(key string) int {
	s.mu.RLock()
	defer s.mu.RUnlock()

	value, found := s.data[key]
	if !found {
		return 0
	}
	if value.ExpiresAt != nil && value.ExpiresAt.Before(time.Now()) {
		return 0
	}
	return len(key) + value.SizeBytes()
}
