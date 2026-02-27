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
	"sync"
	"time"
)

// TODO(step-3): Finalize store behavior and remove training TODOs.
// Needed updates:
// 1. Add deterministic pattern handling for Keys(pattern).
// 2. Decide passive vs active expiry semantics for Get/Exists consistency.
// 3. Consider expiry index (heap) if scan cost becomes high.

var (
	ErrKeyNotFound = errors.New("key not found")
	ErrWrongType   = errors.New("wrong type")
)

// Store is the core in-memory data structure.
// It is thread-safe using RWMutex.
type Store struct {
	// mu protects the data map from concurrent access.
	// RWMutex allows multiple readers or one writer.
	mu sync.RWMutex

	// data holds the key-value pairs.
	// Key is the string key used by clients.
	// Value is a pointer to the generic Value struct.
	data map[string]*Value

	// dirtyKeys counts the number of modifications since the last snapshot.
	dirtyKeys int

	// snapshotPath is the path where the snapshot is saved.
	snapshotPath string

	// TODO: Add a Min-Heap or Priority Queue field here for efficient expiry management.
	// This will allow us to quickly find the next key that needs to expire
	// without scanning the entire map.
}

// NewStore initializes a new Store instance.
func NewStore() *Store {
	storeMap := make(map[string]*Value)

	return &Store{
		data: storeMap,
	}
}

func (s *Store) SetSnapshotPath(path string) {
	s.snapshotPath = path
}

// Set stores a value for a given key with an optional TTL.
// It overwrites any existing value.
func (s *Store) Set(key string, value *Value, ttl time.Duration) error {
	// TASK: Implement Set
	s.mu.Lock()
	defer s.mu.Unlock()

	// Note: We assume the caller has already set ExpiresAt in the Value struct
	// or we set it here if ttl > 0 is passed.
	if ttl > 0 {
		expiration := time.Now().Add(ttl)
		value.ExpiresAt = &expiration
	}

	s.data[key] = value
	s.dirtyKeys++

	// 1. Acquire Write Lock (s.mu.Lock()) --Done
	// 2. If ttl > 0, update value.ExpiresAt --Done
	// 3. Store the value in s.data[key] --Done
	// 4. (Optional for now) Update the expiry priority queue
	// 5. Release Lock (defer s.mu.Unlock()) --Done
	return nil
}

// Get retrieves a value by key.
// It returns the value and a boolean indicating if it was found.
// It should also check if the value has expired before returning.
func (s *Store) Get(key string) (*Value, bool) {
	// TASK: Implement Get
	s.mu.RLock()
	defer s.mu.RUnlock()

	value, found := s.data[key]

	if !found {
		return nil, false
	}

	if value.ExpiresAt != nil && value.ExpiresAt.Before(time.Now()) {
		// delete(s.data, key)
		return nil, false
	}

	return value, true
	// 1. Acquire Read Lock (s.mu.RLock()) - defer Unlock
	// 2. Lookup key in s.data
	// 3. If not found, return nil, false
	// 4. If found, check if it is expired (value.ExpiresAt.Before(time.Now()))
	//    - If expired, return nil, false (and potentially trigger a delete,
	//      but read-only operations usually shouldn't modify state if we want strict read-locking.
	//      Passive expiry is a design choice. For now, just return not found.)
	// 5. If valid, return value, true
}

// Del removes a key from the store.
func (s *Store) Del(key string) bool {
	// TASK: Implement Del

	s.mu.Lock()
	defer s.mu.Unlock()

	_, found := s.data[key]
	if !found {
		return false
	}

	delete(s.data, key)
	s.dirtyKeys++
	return true

	// 1. Acquire Write Lock
	// 2. Check if key exists
	// 3. If exists, delete from map
	// 4. Return true if deleted, false if not found
}

// Exists checks if a key exists and is valid (not expired).
func (s *Store) Exists(key string) bool {
	// TASK: Implement Exists

	_, found := s.Get(key)
	if !found {
		return false
	}

	return true
	// 1. Reuse Get logic or simple map check + expiry check
}

// Keys returns all keys matching a pattern.
// For now, it returns all keys if no pattern is supported.
func (s *Store) Keys(pattern string) []string {
	// TASK: Implement Keys

	s.mu.RLock()
	defer s.mu.RUnlock()

	validKeys := make([]string, 0)

	for key, value := range s.data {
		if value.ExpiresAt != nil && value.ExpiresAt.Before(time.Now()) {
			continue
		}

		validKeys = append(validKeys, key)
	}

	return validKeys
}

// GetKeySize returns the byte cost of an existing key:
//
//	len(key) + len(rawValue) + 16   (16 = per-entry overhead estimate)
//
// Returns 0 if the key does not exist or has already expired.
// Called by the tenant quota layer before every Set/Del to calculate the
// memory delta without modifying any state.
//
// TODO(step-4-1): Acquire s.mu.RLock(); defer s.mu.RUnlock().
// TODO(step-4-2): Look up the key in s.data. Return 0 if not found.
// TODO(step-4-3): Check expiry:
//
//	if value.ExpiresAt != nil && value.ExpiresAt.Before(time.Now()) { return 0 }
//
// TODO(step-4-4): Return len(key) + <size of stored value in bytes> + 16.
//
//	Use whichever method/field on *Value exposes the raw byte length.

// GetKeySize returns the byte cost of an existing key:
// len(key) + len(rawValue) + 16 (16 = per-entry overhead estimate)
func (s *Store) GetKeySize(key string) int {
	s.mu.RLock()
	defer s.mu.RUnlock()

	// Look up the key in the map
	value, found := s.data[key]
	if !found {
		return 0
	}

	// Check for expiration
	if value.ExpiresAt != nil && value.ExpiresAt.Before(time.Now()) {
		return 0
	}

	// Calculate the size based on the underlying type in the interface
	var payloadSize int
	switch v := value.Data.(type) {
	case string:
		payloadSize = len(v)
	case []string:
		// For a list, we count the length of all strings in the slice
		for _, s := range v {
			payloadSize += len(s)
		}
	case map[string]string:
		// For a hash, we count keys and values
		for k, val := range v {
			payloadSize += len(k) + len(val)
		}
	case map[string]struct{}:
		// For a set, we only count the keys
		for k := range v {
			payloadSize += len(k)
		}
	default:
		payloadSize = 0
	}

	// Return key length + calculated payload + 16-byte overhead
	return len(key) + payloadSize + 16
}
