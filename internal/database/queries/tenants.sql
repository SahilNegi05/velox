-- name: LoadAllTenants :many
SELECT id, user_id, name, status,
       max_memory, max_keys, max_connections, max_ops_per_sec,
       created_at, updated_at
FROM tenants
WHERE deleted_at IS NULL
ORDER BY created_at ASC;

-- name: LoadTenant :one
SELECT id, user_id, name, status,
       max_memory, max_keys, max_connections, max_ops_per_sec,
       created_at, updated_at
FROM tenants
WHERE id = $1 AND deleted_at IS NULL;

-- name: UpsertTenant :exec
INSERT INTO tenants
  (id, user_id, name, status,
   max_memory, max_keys, max_connections, max_ops_per_sec,
   created_at, updated_at, deleted_at)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW(),$10)
ON CONFLICT (id) DO UPDATE SET
  status           = EXCLUDED.status,
  max_memory       = EXCLUDED.max_memory,
  max_keys         = EXCLUDED.max_keys,
  max_connections  = EXCLUDED.max_connections,
  max_ops_per_sec  = EXCLUDED.max_ops_per_sec,
  updated_at       = NOW(),
  deleted_at       = EXCLUDED.deleted_at;
