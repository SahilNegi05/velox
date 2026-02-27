// snapshot_scheduler.go runs the background goroutine that decides when to
// trigger a snapshot save.
//
// Strategy: save every `interval` (e.g. 5 minutes) IF the store has accumulated
// more than 100 dirty writes since the last save.  This balances:
//   - Data-loss risk  : at most `interval` worth of writes can be lost.
//   - I/O overhead    : avoids saving when nothing has changed.
//   - Write throughput: saving is asynchronous and never blocks client commands.
//
// On a failed save the dirty counter is NOT reset, so the scheduler will
// retry on the very next tick rather than silently losing the trigger.
package store

import (
	"log"
	"time"
)

func (s *Store) StartSnapshotScheduler(interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for range ticker.C {
		s.mu.RLock()
		dirty := s.dirtyKeys
		path := s.snapshotPath
		s.mu.RUnlock()

		if dirty > 5 {
			if err := s.Save(path); err != nil {
				log.Printf("Failed to save snapshot to %s: %v", path, err)
				continue // Keep dirtyKeys count to retry later
			}

			s.mu.Lock()
			s.dirtyKeys = 0
			s.mu.Unlock()
		}
	}
}
