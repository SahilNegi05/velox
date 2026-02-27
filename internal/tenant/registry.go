// registry.go owns the persistent storage of tenant metadata in PostgreSQL.
//
// Responsibilities:
//   - LoadAll  : bulk-load all non-deleted tenants at server startup.
//   - Load     : fetch a single tenant row (used by the lazy loader).
//   - Save     : upsert tenant metadata whenever state changes.
//
// Step-4 implementation guide — work through the TODOs in order.
// Each function has a clear SQL contract described in its TODO comments.
package tenant

import (
	"database/sql"
	"errors"
	"time"
)

// ---------------------------------------------------------------------------
// TenantRegistry
// ---------------------------------------------------------------------------

// TenantRegistry reads and writes tenant metadata from/to PostgreSQL.
// It does NOT manage in-memory state — that is TenantManager's job.
type TenantRegistry struct {
	db *sql.DB
}

// NewTenantRegistry constructs a registry backed by the given *sql.DB.
//
// TODO(step-4): Optionally accept a context or logger for observability.
func NewTenantRegistry(db *sql.DB) *TenantRegistry {
	return &TenantRegistry{db: db}
}

// ---------------------------------------------------------------------------
// LoadAll — startup bulk load
// ---------------------------------------------------------------------------

// LoadAll fetches all non-deleted tenants from PostgreSQL and returns them
// as a map keyed by tenant ID.  Called once during server startup to pre-warm
// the in-memory tenant map.
//
// TODO(step-4-1): Execute the following query:
//
//	SELECT id, user_id, name, status,
//	       max_memory, max_keys, max_connections, max_ops_per_sec,
//	       created_at, updated_at
//	FROM tenants
//	WHERE deleted_at IS NULL
//	ORDER BY created_at ASC
//
// TODO(step-4-2): For each row, call scanTenant(rows) to populate a *Tenant.
//
// TODO(step-4-3): Collect results into map[string]*Tenant{} keyed by tenant.ID.
//
// TODO(step-4-4): Return the map and any scan/query error.
func (r *TenantRegistry) LoadAll() (map[string]*Tenant, error) {
	// TODO(step-4-1 → step-4-4): implement
	var qeury = `
	 SELECT id, user_id, name, status,
	        max_memory, max_keys, max_connections, max_ops_per_sec,
	        created_at, updated_at
	 FROM tenants
	 WHERE deleted_at IS NULL
	 ORDER BY created_at ASC
	`
	rows, err := r.db.Query(qeury)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	tenants := make(map[string]*Tenant)
	for rows.Next() {
		var (
			id, userID, name, status     string
			maxMemory, maxKeys           int64
			maxConnections, maxOpsPerSec int
			createdAt                    time.Time
		)
		if err := rows.Scan(
			&id, &userID, &name, &status,
			&maxMemory, &maxKeys, &maxConnections, &maxOpsPerSec,
			&createdAt,
		); err != nil {
			return nil, err
		}
		tenant := scanTenant(id, userID, name, status, maxMemory, maxKeys, maxConnections, maxOpsPerSec, createdAt)
		tenants[id] = tenant
	}

	return tenants, nil
}

// ---------------------------------------------------------------------------
// Load — single-tenant lazy fetch
// ---------------------------------------------------------------------------

// Load fetches a single tenant row by ID.
// Returns ErrTenantNotFound if the row does not exist or has been soft-deleted.
//
// TODO(step-4-1): Execute the following query:
//
//	SELECT id, user_id, name, status,
//	       max_memory, max_keys, max_connections, max_ops_per_sec,
//	       created_at, updated_at
//	FROM tenants
//	WHERE id = $1 AND deleted_at IS NULL
//
// TODO(step-4-2): If the query returns sql.ErrNoRows, return nil, ErrTenantNotFound.
//
// TODO(step-4-3): Call scanTenant (adapt for single-row) and return the *Tenant.
func (r *TenantRegistry) Load(id string) (*Tenant, error) {
	// TODO(step-4-1 → step-4-3): implement
	query := `
		SELECT id, user_id, name, status,
		       max_memory, max_keys, max_connections, max_ops_per_sec,
		       created_at, updated_at
		FROM tenants
		WHERE id = $1 AND deleted_at IS NULL
	`
	rows, err := r.db.Query(query, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	if !rows.Next() {
		return nil, ErrTenantNotFound
	}

	var (
		tid, userID, name, status string
		maxMemory, maxKeys        int64
		maxConnections, maxOps    int
		createdAt                 time.Time
	)
	if err := rows.Scan(
		&tid, &userID, &name, &status,
		&maxMemory, &maxKeys, &maxConnections, &maxOps,
		&createdAt,
	); err != nil {
		return nil, err
	}

	return scanTenant(tid, userID, name, status, maxMemory, maxKeys, maxConnections, maxOps, createdAt), nil
}

// ---------------------------------------------------------------------------
// Save — upsert
// ---------------------------------------------------------------------------

// Save persists a tenant's metadata using INSERT … ON CONFLICT DO UPDATE.
// This handles both creation (first Save) and updates (status changes, quota
// changes) with a single query.
//
// TODO(step-4-1): Build the upsert query:
//
//	INSERT INTO tenants
//	  (id, user_id, name, status,
//	   max_memory, max_keys, max_connections, max_ops_per_sec,
//	   created_at, updated_at, deleted_at)
//	VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW(),$10)
//	ON CONFLICT (id) DO UPDATE SET
//	  status           = EXCLUDED.status,
//	  max_memory       = EXCLUDED.max_memory,
//	  max_keys         = EXCLUDED.max_keys,
//	  max_connections  = EXCLUDED.max_connections,
//	  max_ops_per_sec  = EXCLUDED.max_ops_per_sec,
//	  updated_at       = NOW(),
//	  deleted_at       = EXCLUDED.deleted_at
//
// TODO(step-4-2): Pass tenant fields as $N parameters — never interpolate
//
//	values directly into the SQL string.
//
// TODO(step-4-3): Handle deleted_at: pass NULL when tenant.DeletedAt == nil,
//
//	otherwise pass *tenant.DeletedAt.
//
// TODO(step-4-4): Return any exec error.
func (r *TenantRegistry) Save(tenant *Tenant) error {
	// TODO(step-4-1 → step-4-4): implement
	query := `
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
		  deleted_at       = EXCLUDED.deleted_at
	`
	// Quota fields live on tenant.Quota; user_id and name are not on the struct.
	// $9 = created_at, $10 = deleted_at (updated_at uses NOW() in the query).
	var quota *Quota
	if tenant.Quota != nil {
		quota = tenant.Quota
	} else {
		quota = &Quota{}
	}
	_, err := r.db.Exec(query,
		tenant.ID, "", "", string(tenant.Status),
		quota.MaxMemory, quota.MaxKeys, quota.MaxConnections, quota.MaxOpsPerSec,
		tenant.CreatedAt, tenant.DeletedAt,
	)
	if err != nil {
		return err
	}
	return nil
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

// scanTenant maps a single database row into a *Tenant (metadata only).
// The caller is responsible for populating tenant.Store separately.
//
// TODO(step-4): Scan the columns returned by LoadAll / Load queries into
//
//	a new *Tenant.  Map DB columns to struct fields:
//	  id              → tenant.ID
//	  user_id         → (store on Tenant if needed, else discard)
//	  name            → (store on Tenant if needed)
//	  status          → tenant.Status  (cast string → TenantStatus)
//	  max_memory      → tenant.Quota.MaxMemory
//	  max_keys        → tenant.Quota.MaxKeys
//	  max_connections → tenant.Quota.MaxConnections
//	  max_ops_per_sec → tenant.Quota.MaxOpsPerSec
//	  created_at      → tenant.CreatedAt
func scanTenant(id, userID, name, status string,
	maxMemory, maxKeys int64,
	maxConnections, maxOpsPerSec int,
	createdAt time.Time,
) *Tenant {
	// userID and name are not fields on Tenant (they live in the auth layer),
	// so we intentionally discard them here.
	_ = userID
	_ = name

	return &Tenant{
		ID:        id,
		Status:    TenantStatus(status),
		CreatedAt: createdAt,
		Quota: &Quota{
			MaxMemory:      maxMemory,
			MaxKeys:        maxKeys,
			MaxConnections: maxConnections,
			MaxOpsPerSec:   maxOpsPerSec,
		},
		Stats: &Stats{},
	}
}

// Ensure sql package is used (will be removed once queries are implemented).
var _ = sql.ErrNoRows
var _ = errors.New
