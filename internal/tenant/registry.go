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
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"ByteJar/internal/database/db"
)

// ---------------------------------------------------------------------------
// TenantRegistry
// ---------------------------------------------------------------------------

// TenantRegistry reads and writes tenant metadata from/to PostgreSQL.
// It does NOT manage in-memory state — that is TenantManager's job.
type TenantRegistry struct {
	q *db.Queries
}

// NewTenantRegistry constructs a registry backed by the given pgx connection pool.
func NewTenantRegistry(conn db.DBTX) *TenantRegistry {
	return &TenantRegistry{q: db.New(conn)}
}

// ---------------------------------------------------------------------------
// LoadAll — startup bulk load
// ---------------------------------------------------------------------------

// LoadAll fetches all non-deleted tenants from PostgreSQL and returns them
// as a map keyed by tenant ID. Called once during server startup to pre-warm
// the in-memory tenant map.
func (r *TenantRegistry) LoadAll() (map[string]*Tenant, error) {
	rows, err := r.q.LoadAllTenants(context.Background())
	if err != nil {
		return nil, err
	}

	tenants := make(map[string]*Tenant, len(rows))
	for _, row := range rows {
		tenant := scanTenant(
			row.ID,
			row.UserID,
			row.Name,
			row.Status,
			row.MaxMemory,
			row.MaxKeys,
			int(row.MaxConnections),
			int(row.MaxOpsPerSec),
			row.CreatedAt.Time,
		)
		tenants[row.ID] = tenant
	}

	return tenants, nil
}

// ---------------------------------------------------------------------------
// Load — single-tenant lazy fetch
// ---------------------------------------------------------------------------

// Load fetches a single tenant row by ID.
// Returns ErrTenantNotFound if the row does not exist or has been soft-deleted.
func (r *TenantRegistry) Load(id string) (*Tenant, error) {
	row, err := r.q.LoadTenant(context.Background(), id)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, ErrTenantNotFound
		}
		return nil, err
	}

	return scanTenant(
		row.ID,
		row.UserID,
		row.Name,
		row.Status,
		row.MaxMemory,
		row.MaxKeys,
		int(row.MaxConnections),
		int(row.MaxOpsPerSec),
		row.CreatedAt.Time,
	), nil
}

// ---------------------------------------------------------------------------
// Save — upsert
// ---------------------------------------------------------------------------

// Save persists a tenant's metadata using INSERT … ON CONFLICT DO UPDATE.
// This handles both creation (first Save) and updates (status changes, quota
// changes) with a single query.
func (r *TenantRegistry) Save(tenant *Tenant) error {
	var quota *Quota
	if tenant.Quota != nil {
		quota = tenant.Quota
	} else {
		quota = &Quota{}
	}

	var deletedAt pgtype.Timestamp
	if tenant.DeletedAt != nil {
		deletedAt = pgtype.Timestamp{Time: *tenant.DeletedAt, Valid: true}
	}

	arg := db.UpsertTenantParams{
		ID:             tenant.ID,
		UserID:         "", // Stored separately in auth layer
		Name:           "", // Stored separately in auth layer
		Status:         string(tenant.Status),
		MaxMemory:      quota.MaxMemory,
		MaxKeys:        quota.MaxKeys,
		MaxConnections: int32(quota.MaxConnections),
		MaxOpsPerSec:   int32(quota.MaxOpsPerSec),
		CreatedAt:      pgtype.Timestamp{Time: tenant.CreatedAt, Valid: true},
		DeletedAt:      deletedAt,
	}

	return r.q.UpsertTenant(context.Background(), arg)
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

// scanTenant maps a single database row into a *Tenant (metadata only).
// The caller is responsible for populating tenant.Store separately.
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
