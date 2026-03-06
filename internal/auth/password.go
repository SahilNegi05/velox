package auth

import (
	"errors"

	"golang.org/x/crypto/bcrypt"
)

// BcryptCost is the work factor passed to bcrypt. DefaultCost is 10; 12 is
// recommended for user-facing passwords if hardware can sustain <100 ms per
// hash.
const BcryptCost = 12

// bcryptMaxBytes is the maximum password length bcrypt will process. Any bytes
// beyond this limit are silently truncated by the algorithm, which means two
// distinct passwords can produce the same hash.
const bcryptMaxBytes = 72

// HashPassword hashes a plaintext password using bcrypt and returns the
// self-contained hash string (algorithm + cost + salt + digest).
//
// An error is returned if:
//   - The password exceeds 72 bytes (bcrypt's hard truncation limit).
//   - bcrypt itself fails (e.g. invalid cost, OS entropy shortage).
func HashPassword(password string) (string, error) {
	// Guard against bcrypt's silent 72-byte truncation.
	// Two passwords that share the same first 72 bytes would otherwise hash
	// identically. We reject early so callers can surface a validation error.
	if len(password) > bcryptMaxBytes {
		return "", errors.New("password exceeds bcrypt 72-byte limit")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), BcryptCost)
	if err != nil {
		return "", err
	}
	return string(hash), nil
}

// CheckPassword reports whether plaintext password matches the stored bcrypt
// hash. The comparison is constant-time by design.
func CheckPassword(password, hash string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil
}

/*
Security Notes:

1. Input Limits: bcrypt silently truncates at 72 bytes. This package enforces
   that limit. For longer passphrases, consider a pre-hash strategy (e.g. SHA-256)
   before bcrypt, though enforcing a reasonable limit at the API layer is usually
   preferred.

2. Algorithm choice: bcrypt is used for its proven resistance to GPU-based
   brute-force attacks.

3. Plaintext handling: Never log, print, or serialise the `password` parameter.
*/
