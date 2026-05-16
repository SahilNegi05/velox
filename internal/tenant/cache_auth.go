package tenant

import (
	"context"
	"errors"
	"time"

	"ByteJar/internal/auth"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ErrInvalidCacheAPIKey is returned when the raw credential is missing, malformed,
// revoked, or does not match any active tenant API key.
var ErrInvalidCacheAPIKey = errors.New("invalid cache API key")

// ResolveTenantIDForAPIKey looks up a tenant API key by SHA-256 hash and returns
// the owning tenant ID when the key is active and the tenant is not soft-deleted.
// Only keys with prefix auth.APIKeyPrefix are accepted.
func ResolveTenantIDForAPIKey(ctx context.Context, pool *pgxpool.Pool, rawKey string) (tenantID string, err error) {
	if pool == nil {
		return "", errors.New("database pool is nil")
	}
	if rawKey == "" || len(rawKey) < len(auth.APIKeyPrefix) {
		return "", ErrInvalidCacheAPIKey
	}
	if rawKey[:len(auth.APIKeyPrefix)] != auth.APIKeyPrefix {
		return "", ErrInvalidCacheAPIKey
	}

	hash := auth.HashAPIKey(rawKey)

	err = pool.QueryRow(ctx, `
		SELECT k.tenant_id
		FROM api_keys k
		INNER JOIN tenants t ON t.id = k.tenant_id
			AND t.deleted_at IS NULL
			AND t.status = 'active'
		WHERE k.key_hash = $1
			AND k.revoked_at IS NULL
			AND (k.expires_at IS NULL OR k.expires_at > NOW())
		LIMIT 1
	`, hash).Scan(&tenantID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", ErrInvalidCacheAPIKey
		}
		return "", err
	}

	// Best-effort: update last_used_at without blocking the hot path.
	go touchAPIKeyLastUsed(pool, hash)

	return tenantID, nil
}

func touchAPIKeyLastUsed(pool *pgxpool.Pool, keyHash string) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	_, _ = pool.Exec(ctx, `
		UPDATE api_keys SET last_used_at = NOW() WHERE key_hash = $1 AND revoked_at IS NULL
	`, keyHash)
}
