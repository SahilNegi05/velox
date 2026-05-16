-- 008_security_hardening.sql — API key expiry, email verification, audit log
-- Safe to re-run (IF NOT EXISTS / guarded ALTERs).

ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token VARCHAR(128);

-- Existing accounts remain usable (treated as verified).
UPDATE users SET email_verified_at = COALESCE(email_verified_at, created_at::timestamptz)
WHERE email_verified_at IS NULL;

CREATE TABLE IF NOT EXISTS audit_log (
    id          BIGSERIAL PRIMARY KEY,
    user_id     VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tenant_id   VARCHAR(64) REFERENCES tenants(id) ON DELETE SET NULL,
    action      TEXT NOT NULL,
    ip_address  TEXT,
    user_agent  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_user ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
