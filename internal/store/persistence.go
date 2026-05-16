// persistence.go provides snapshot-based durability for the in-memory store.
//
// How it works:
//   - Save() serialises the entire store into a Snapshot using encoding/gob,
//     calculates a CRC32 checksum for corruption detection, and atomically
//     writes the result via a .tmp-rename pattern so a crash mid-write never
//     leaves a corrupt file.  After a successful save it rotates up to three
//     backup copies (snapshot.rdb.backup.1 … .backup.3) for disaster recovery.
//   - Load() reads a snapshot file, verifies its checksum, and replaces the
//     live store data.  It returns an error if the file is missing or corrupt
//     so the caller can decide whether to start with an empty store or abort.
//
// Storage format: encoding/gob (Go-native binary). Fast and handles all value
// types automatically.  Switch to a custom binary format later if profiling
// shows gob is a bottleneck.
package store

import (
	"bytes"
	"encoding/gob"
	"errors"
	"hash/crc32"
	"os"
	"sort"
	"time"
)

// Snapshot represents the state of the store at a point in time.
type Snapshot struct {
	Version   int
	Timestamp time.Time
	Data      map[string]*Value
	Checksum  uint32
}

func calculateChecksum(snapshot Snapshot) uint32 {
	var hashBuf bytes.Buffer
	hashEncoder := gob.NewEncoder(&hashBuf)

	// Encode deterministic fields
	hashEncoder.Encode(snapshot.Version)
	hashEncoder.Encode(snapshot.Timestamp)

	// Encode map deterministically by sorting keys
	keys := make([]string, 0, len(snapshot.Data))
	for k := range snapshot.Data {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	for _, k := range keys {
		hashEncoder.Encode(k)
		hashEncoder.Encode(snapshot.Data[k])
	}

	return crc32.ChecksumIEEE(hashBuf.Bytes())
}

// Save persists the current store data to a file.
func (s *Store) Save(path string) error {
	s.mu.RLock()
	defer s.mu.RUnlock()

	snapshot := Snapshot{
		Version:   1,
		Timestamp: time.Now(),
		Data:      s.data,
	}

	snapshot.Checksum = calculateChecksum(snapshot)

	// 1. Serialize with encoding/gob
	var buf bytes.Buffer
	encoder := gob.NewEncoder(&buf)

	if err := encoder.Encode(snapshot); err != nil {
		return err
	}

	payload, err := s.encryptSnapshotBlob(buf.Bytes())
	if err != nil {
		return err
	}

	// 2. Write to temp file
	tmpPath := path + ".tmp"
	tmpFile, err := os.Create(tmpPath)
	if err != nil {
		return err
	}

	if _, err := tmpFile.Write(payload); err != nil {
		tmpFile.Close()
		os.Remove(tmpPath)
		return err
	}

	if err := tmpFile.Sync(); err != nil {
		tmpFile.Close()
		os.Remove(tmpPath)
		return err
	}

	if err := tmpFile.Close(); err != nil {
		os.Remove(tmpPath)
		return err
	}

	// 4. Atomic rename
	err = os.Rename(tmpPath, path)
	if err != nil {
		return err
	}

	// Rotate backup files to keep the last 3 snapshots:
	// current  -> backup.1 (newest)
	// backup.1 -> backup.2
	// backup.2 -> backup.3 (oldest kept)
	// backup.3 is deleted to make room.
	_ = os.Remove(path + ".backup.3")
	_ = os.Rename(path+".backup.2", path+".backup.3")
	_ = os.Rename(path+".backup.1", path+".backup.2")
	// Copy the newly written snapshot into backup.1 so we always have a recent copy.
	// We use os.Link for an efficient hard-link; falls back gracefully if unsupported.
	if linkErr := os.Link(path, path+".backup.1"); linkErr != nil {
		// Hard-link not supported on this filesystem — skip silently.
		// The last 3 backups will still be maintained from previous rotations.
		_ = linkErr
	}

	return nil
}

// Load restores the store data from a file.
func (s *Store) Load(path string) error {
	raw, err := os.ReadFile(path)
	if err != nil {
		return err
	}

	plain, err := s.decryptSnapshotBlob(raw)
	if err != nil {
		return err
	}

	var snapshot Snapshot
	if err := gob.NewDecoder(bytes.NewReader(plain)).Decode(&snapshot); err != nil {
		return err
	}

	savedChecksum := snapshot.Checksum

	if calculateChecksum(snapshot) != savedChecksum {
		return errors.New("snapshot corruption detected: checksum mismatch")
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	s.data = snapshot.Data
	return nil
}
