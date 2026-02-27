// expiry.go implements active key expiration — the background process that
// periodically scans for and deletes keys whose TTL has elapsed.
//
// The algorithm mirrors Redis's own probabilistic expiry strategy:
//  1. Every 100 ms (configurable), sample up to 20 random keys.
//  2. Delete any that are expired.
//  3. If more than 25% of the sample was expired, repeat immediately —
//     this self-corrects when many keys expire at once without doing a full scan.
//
// Passive expiry (returning "not found" when Get is called on an expired key)
// is handled separately inside store.go's Get method.
package store

import "time"

// StartExpiryLoop starts the background process for removing expired keys.
// usage: go store.StartExpiryLoop(100 * time.Millisecond)
func (s *Store) StartExpiryLoop(interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for range ticker.C {
		s.cleanupExpiredKeys()
	}
}

// cleanupExpiredKeys implements the Redis expiry algorithm
func (s *Store) cleanupExpiredKeys() {
	const (
		sampleSize       = 20   // Number of keys to sample
		expiredThreshold = 0.25 // If >25% are expired, repeat
	)

	for {
		// Collect sample keys
		keys := s.getSampleKeys(sampleSize)
		if len(keys) == 0 {
			return // No keys to check
		}

		// Check and delete expired keys
		expiredCount := 0
		now := time.Now()

		for _, key := range keys {
			s.mu.Lock()
			value, exists := s.data[key]

			// Check if key exists and is expired
			if exists && value.ExpiresAt != nil && value.ExpiresAt.Before(now) {
				delete(s.data, key)
				expiredCount++
			}
			s.mu.Unlock()
		}

		// If less than 25% were expired, we're done
		expiredRatio := float64(expiredCount) / float64(len(keys))
		if expiredRatio <= expiredThreshold {
			break
		}
		// Otherwise, repeat the process (many keys are expiring)
	}
}

// getSampleKeys returns up to n random keys from the store
func (s *Store) getSampleKeys(n int) []string {
	s.mu.RLock()
	defer s.mu.RUnlock()

	keys := make([]string, 0, n)
	count := 0

	// Go's map iteration is already randomized
	for key := range s.data {
		keys = append(keys, key)
		count++
		if count >= n {
			break
		}
	}

	return keys
}
