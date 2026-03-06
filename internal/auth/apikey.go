package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
)

// Package auth — apikey.go
//
// Purpose:
//   Provides API key generation, hashing, and verification.
//   API keys allow tenants to authenticate to the cache server without exposing
//   the user's JWT credentials.  They follow a "show once, store hashed" model.

const (
	APIKeyPrefix = "bjar_"
	APIKeyLength = 32
)

// GenerateAPIKey generates a new API key.
// Returns the full raw key (shown to user once) and an 8-char display prefix (stored in DB).
func GenerateAPIKey() (raw, prefix string, err error) {
	randomKey := make([]byte, APIKeyLength)
	if _, err = rand.Read(randomKey); err != nil {
		return "", "", err
	}
	encoded := hex.EncodeToString(randomKey) // encode once
	raw = APIKeyPrefix + encoded
	prefix = raw[:len(APIKeyPrefix)+8] // "bjar_" + first 8 hex chars
	return raw, prefix, nil
}

// HashAPIKey hashes the given raw API key using SHA-256.
func HashAPIKey(raw string) string {
	sha := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sha[:])
}

// VerifyAPIKey verifies the given raw API key against the stored hash.
func VerifyAPIKey(raw, storedHash string) bool {
	return HashAPIKey(raw) == storedHash
}

// Best Practices:
//   - Never log or return the raw API key after the initial creation response.
//   - Update last_used_at on each successful authentication (async/best-effort
//     to avoid a DB write on every cache request; consider a write-back buffer).
//   - Implement soft-delete via revoked_at (not a hard DELETE) so audit logs
//     can trace when a compromised key was active.
//   - Rate-limit API key lookups per second to prevent brute-force enumeration
//     of the key space.
