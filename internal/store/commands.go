// commands.go implements the high-level Redis command handlers that sit on top
// of the raw Store operations.
//
// Each Execute* method corresponds to a single Redis command (e.g. GET, SET,
// LPUSH). The protocol layer in internal/protocol/conn.go calls these methods
// after parsing a client command, and they in turn call the low-level Store
// methods (Get, Set, Del …) while enforcing type safety and returning
// Redis-compatible errors like ErrKeyNotFound and ErrWrongType.
//
// When adding a new Redis command:
//  1. Implement its Execute* method here.
//  2. Register the command name in internal/protocol/conn.go's switch statement.
package store

import (
	"time"
)

// This file implements the high-level commands that wrap the internal Store operations.
// These methods will be called by the Protocol Parser when a command is received.

// ExecuteGet handles the GET command.
// Returns the string value or error if key doesn't exist or is not a string.
func (s *Store) ExecuteGet(key string) (string, error) {
	// TASK: Implement ExecuteGet
	value, found := s.Get(key)

	if !found {
		return "", ErrKeyNotFound
	}

	if value.Type != TypeString {
		return "", ErrWrongType
	}

	return value.Data.(string), nil
}

// ExecuteSet handles the SET command.
func (s *Store) ExecuteSet(key string, value string, ttl time.Duration) error {
	// TASK: Implement ExecuteSet
	val := NewValueString(value, ttl)
	s.Set(key, val, 0) // Pass 0 because TTL is already in val.ExpiresAt

	return nil
}

// ExecuteDel handles the DEL command.
// Returns the number of keys deleted (0 or 1 for now).
func (s *Store) ExecuteDel(key string) (int, error) {
	// TASK: Implement ExecuteDel
	deleted := s.Del(key)
	if deleted {
		return 1, nil
	}
	return 0, nil
}

// ExecuteExpire updates the TTL of a key.
func (s *Store) ExecuteExpire(key string, ttl time.Duration) (bool, error) {
	// TASK: Implement ExecuteExpire

	s.mu.Lock()
	defer s.mu.Unlock()

	value, found := s.data[key]

	if !found {
		return false, nil
	}

	if ttl > 0 {
		expiration := time.Now().Add(ttl)
		value.ExpiresAt = &expiration
	} else {
		value.ExpiresAt = nil
	}

	s.data[key] = value
	s.dirtyKeys++

	return true, nil
}

// ------------------------------------------------------------------
// Blueprints for missing features
// ------------------------------------------------------------------

// ExecuteExists handles the EXISTS command.
// Returns 1 if the key exists, 0 otherwise.
func (s *Store) ExecuteExists(key string) (int, error) {
	// TODO(step-1): Implement ExecuteExists
	// 1. Check if the key exists using s.Exists(key)
	// 2. Return 1 if true, 0 if false
	exists := s.Exists(key)

	if exists {
		return 1, nil
	}

	return 0, nil
}

// ExecuteTTL handles the TTL command.
// Returns the remaining time to live in seconds, -1 if no expiry, -2 if key does not exist.
func (s *Store) ExecuteTTL(key string) (int64, error) {
	// TODO(step-1): Implement ExecuteTTL
	// 1. Acquire read lock
	// 2. Check if key exists (return -2 if not found)
	// 3. Check if key has ExpiresAt set (return -1 if nil)
	// 4. Calculate time.Until(value.ExpiresAt).Seconds() and return it
	s.mu.RLock()
	defer s.mu.RUnlock()

	value, found := s.data[key]

	if !found {
		return -2, nil
	}

	if value.ExpiresAt == nil {
		return -1, nil
	}

	remainingTime := time.Until(*value.ExpiresAt)

	return int64(remainingTime.Seconds()), nil
}

// ExecuteLPush handles the LPUSH command for Lists.
func (s *Store) ExecuteLPush(key string, values ...string) (int, error) {
	// TODO(step-1): Implement ExecuteLPush
	// 1. Acquire write lock
	// 2. Fetch key from s.data
	// 3. If missing, create new Value with TypeList and an empty slice/linked list
	// 4. If exists but Type != TypeList, return ErrWrongType
	// 5. Prepend `values` to the list
	// 6. Return the new length of the list
	// 7. Increment s.dirtyKeys

	s.mu.Lock()
	defer s.mu.Unlock()

	val, found := s.data[key]

	if !found {
		// Step 3: Create a new Value with TypeList and an empty slice
		val = &Value{Type: TypeList, Data: []string{}}
	} else if val.Type != TypeList {
		// Step 4: Key exists but holds a different type
		return 0, ErrWrongType
	}

	// Step 5: Prepend all values; iterate in reverse so the first arg ends at the head
	list := val.Data.([]string)
	for i := len(values) - 1; i >= 0; i-- {
		list = append([]string{values[i]}, list...)
	}
	val.Data = list
	s.data[key] = val

	// Step 7: Mark dirty
	s.dirtyKeys++

	// Step 6: Return the new length
	return len(list), nil
}

// ExecuteHSet handles the HSET command for Hashes.
func (s *Store) ExecuteHSet(key string, field string, fieldValue string) (int, error) {
	// TODO(step-1): Implement ExecuteHSet
	// 1. Acquire write lock
	// 2. Fetch key from s.data
	// 3. If missing, create new Value with TypeHash and an empty map[string]string
	// 4. If exists but Type != TypeHash, return ErrWrongType
	// 5. Check if field already exists in the map (to return 0) or if it's new (return 1)
	// 6. Add or update the field-value pair in the map
	// 7. Increment s.dirtyKeys

	s.mu.Lock()
	defer s.mu.Unlock()

	val, found := s.data[key]

	if !found {
		// Step 3: Create a new Value with TypeHash and an empty map
		val = &Value{Type: TypeHash, Data: map[string]string{}}
	} else if val.Type != TypeHash {
		// Step 4: Key exists but holds a different type
		return 0, ErrWrongType
	}

	// Step 5: Check whether field already exists before mutating
	m := val.Data.(map[string]string)
	_, fieldExists := m[field]

	// Step 6: Add or update the field-value pair
	m[field] = fieldValue
	val.Data = m
	s.data[key] = val

	// Step 7: Mark dirty
	s.dirtyKeys++

	// Return 1 if field was newly added, 0 if it was an update
	if fieldExists {
		return 0, nil
	}
	return 1, nil
}
