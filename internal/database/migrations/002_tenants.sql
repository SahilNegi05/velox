-- 002_tenants.sql  —  tenant table + indexes
--
-- Step-4 implementation checklist (run each TODO before marking it done):
--
-- TODO(step-4-v1): Verify this migration file is registered in your migration
--                  runner (goose, migrate, etc.) and is NOT already applied.
--                  Check with: SELECT * FROM schema_migrations WHERE version = '002';
--
-- TODO(step-4-v2): Run the migration in a dev environment first:
--                    psql $DATABASE_URL -f internal/database/migrations/002_tenants.sql
--                  Then verify the table was created:
--                    \d tenants
--
-- TODO(step-4-v3): Confirm the foreign key to users(id) resolves correctly.
--                  Migration 001 (users table) must be applied first.
--
-- TODO(step-4-v4): After applying, insert a single test tenant row to confirm
--                  the schema accepts valid data:
--                    INSERT INTO tenants
--                      (id, user_id, name, status,
--                       max_memory, max_keys, max_connections, max_ops_per_sec)
--                    VALUES
--                      ('t_test001', '<valid_user_id>', 'Test Tenant', 'active',
--                       104857600, 100000, 100, 1000);
--                  Then clean up: DELETE FROM tenants WHERE id = 't_test001';
--
-- TODO(step-4-v5): If you later need soft-delete support in queries,
--                  add a partial index:
--                    CREATE INDEX idx_tenants_active ON tenants(id)
--                      WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS tenants (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    name VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    max_memory BIGINT NOT NULL,
    max_keys BIGINT NOT NULL,
    max_connections INT NOT NULL,
    max_ops_per_sec INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tenants_user_id ON tenants(user_id);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status);