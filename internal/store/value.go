// Package store defines the core data types used by the in-memory cache.
//
// value.go declares the Value struct and the ValueType enum that represent
// every piece of data the store can hold — strings, lists, hashes, and sets.
// All other store files depend on these types; this is the foundational schema
// of the entire engine.
package store

import (
	"time"
)

// ValueType represents the type of data stored in the cache.
// We use an integer enum for performance and type safety.
type ValueType int

const (
	// TypeString is a simple string value.
	// Underlying data: string
	TypeString ValueType = iota

	// TypeList is a linked list of strings.
	// Underlying data: generic linked list or []string
	TypeList

	// TypeHash is a map of field-value pairs.
	// Underlying data: map[string]string
	TypeHash

	// TypeSet is a set of unique strings.
	// Underlying data: map[string]struct{}
	TypeSet
)

// Value is the container for all data stored in the cache.
// It holds the actual data, its type, and optional expiration metadata.
type Value struct {
	// Type indicates which data structure is stored in Data.
	Type ValueType

	// Data is the actual stored value.
	// We use interface{} to allow storing different types (string, map, list).
	// Type assertions will be needed when retrieving data.
	Data interface{}

	// ExpiresAt holds the exact time when this value should be removed.
	// If nil, the value persists until explicitly deleted.
	ExpiresAt *time.Time
}

// NewValueString creates a new Value of type String.
// This is a helper to ensure type consistency.
func NewValueString(v string, ttl time.Duration) *Value {
	var expiresAt *time.Time

	// If a positive TTL is provided, calculate the absolute expiration time
	if ttl > 0 {
		t := time.Now().Add(ttl)
		expiresAt = &t
	}

	return &Value{
		Type:      TypeString,
		Data:      v,
		ExpiresAt: expiresAt,
	}
}

// SizeBytes returns an estimate of how many bytes this value occupies in memory.
// Used by the quota layer (tenant/quota.go) and the metrics instrumentation in
// store.go to keep CurrentMemory accurate.
// Overhead constant of 16 matches the estimate in GetKeySize.
func (v *Value) SizeBytes() int {
	const overhead = 16
	switch d := v.Data.(type) {
	case string:
		return len(d) + overhead
	case []string:
		total := overhead
		for _, s := range d {
			total += len(s)
		}
		return total
	case map[string]string:
		total := overhead
		for k, val := range d {
			total += len(k) + len(val)
		}
		return total
	case map[string]struct{}:
		total := overhead
		for k := range d {
			total += len(k)
		}
		return total
	default:
		return overhead
	}
}
