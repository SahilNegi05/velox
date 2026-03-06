-- 005_api_keys.sql  —  API key table + indexes
--
-- Implements step-9-ak5 from internal/auth/apikey.go.
--
-- Model: "show once, store hashed"
--   The raw API key is returned to the user exactly once at creation time.
--   Only a SHA-256 hex digest (key_hash) is stored in the database.
--   Soft-delete via revoked_at instead of hard DELETE preserves audit history.
--
-- Run order: must run AFTER 002_tenants.sql (foreign key dependency).
--   psql $DATABASE_URL -f internal/database/migrations/005_api_keys.sql

CREATE TABLE IF NOT EXISTS api_keys (
    id           VARCHAR(32)  PRIMARY KEY,
    tenant_id    VARCHAR(64)  NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name         VARCHAR(128) NOT NULL,
    key_prefix   VARCHAR(13)  NOT NULL,       -- "bjar_" (5) + 8 hex chars = 13 chars, shown in list view
    key_hash     CHAR(64)     NOT NULL UNIQUE, -- SHA-256 hex of the full raw key
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ,                  -- NULL = never used; update async on each auth
    revoked_at   TIMESTAMPTZ                   -- NULL = active; non-NULL = revoked
);

-- Fast tenant-level listing (e.g. GET /tenants/:id/api-keys)
CREATE INDEX IF NOT EXISTS idx_api_keys_tenant ON api_keys(tenant_id);

-- Fast hash lookup on every inbound authenticated request
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);

-- Partial index: only active (non-revoked) keys — keeps auth-path index small
CREATE INDEX IF NOT EXISTS idx_api_keys_active
    ON api_keys(key_hash)
    WHERE revoked_at IS NULL;
