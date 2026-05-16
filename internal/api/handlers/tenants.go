package handlers

// Package handlers — tenants.go
//
// Purpose:
//   HTTP handlers for tenant CRUD and API-key management.
//   Each handler is a method on TenantHandler, which wraps TenantManager and
//   a pgxpool.Pool so it never touches global state.

import (
	"ByteJar/internal/api/middleware"
	"ByteJar/internal/audit"
	"ByteJar/internal/auth"
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// ---------------------------------------------------------------------------
// Shared JSON helpers
// ---------------------------------------------------------------------------

// writeJSON serialises data as JSON with the given HTTP status code.
func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(data); err != nil {
		log.Printf("WARN: writeJSON encode error: %v", err)
	}
}

// writeError returns a structured JSON error response.
func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// ---------------------------------------------------------------------------
// TenantHandler
// ---------------------------------------------------------------------------

// TenantHandler wraps the dependencies used by all tenant/API-key endpoints.
type TenantHandler struct {
	pool *pgxpool.Pool
}

// NewTenantHandler constructs a TenantHandler.
func NewTenantHandler(pool *pgxpool.Pool) *TenantHandler {
	return &TenantHandler{pool: pool}
}

// ---------------------------------------------------------------------------
// CreateTenant — POST /api/v1/tenants
// ---------------------------------------------------------------------------

type createTenantRequest struct {
	Name string `json:"name"`
	Plan string `json:"plan"` // "free" | "pro" | "enterprise"
}

func (h *TenantHandler) CreateTenant(w http.ResponseWriter, r *http.Request) {
	var req createTenantRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if err := validateTenantName(req.Name); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	validPlans := map[string]bool{"free": true, "pro": true, "enterprise": true}
	if !validPlans[req.Plan] {
		writeError(w, http.StatusBadRequest, "plan must be one of: free, pro, enterprise")
		return
	}

	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	ok, err := h.emailVerified(r.Context(), userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to verify account state")
		return
	}
	if !ok {
		writeError(w, http.StatusForbidden, "verify your email before creating tenants")
		return
	}

	// Generate a unique tenant ID.
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate tenant ID")
		return
	}
	tenantID := "t_" + hex.EncodeToString(buf)

	// Look up the plan's quota limits from the plans table (fall back to
	// sensible defaults so the handler works even if the plans table is not
	// yet seeded).
	var maxMemory int64 = 25 * 1024 * 1024 // 25 MB default
	var maxKeys int64 = 10000
	var maxConnections int = 10
	var maxOpsPerSec int = 100

	err = h.pool.QueryRow(r.Context(), `
		SELECT max_memory, max_keys, max_connections, max_ops_per_sec
		FROM plans WHERE name = $1 LIMIT 1
	`, req.Plan).Scan(&maxMemory, &maxKeys, &maxConnections, &maxOpsPerSec)
	if err != nil {
		// Plan row not found – use defaults configured above.
		log.Printf("INFO: plan %q not in DB, using defaults: %v", req.Plan, err)
	}

	now := time.Now()
	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO tenants (id, user_id, name, status, max_memory, max_keys, max_connections, max_ops_per_sec, created_at, updated_at)
		VALUES ($1, $2, $3, 'active', $4, $5, $6, $7, $8, $8)
	`, tenantID, userID, req.Name, maxMemory, maxKeys, maxConnections, maxOpsPerSec, now)
	if err != nil {
		// Check for duplicate via unique constraint.
		writeError(w, http.StatusInternalServerError, "failed to create tenant")
		log.Printf("ERROR: CreateTenant insert: %v", err)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"id":         tenantID,
		"name":       req.Name,
		"plan":       req.Plan,
		"status":     "active",
		"created_at": now.Format(time.RFC3339),
	})
	audit.Log(r.Context(), h.pool, userID, tenantID, "tenant.create", r)
}

// ---------------------------------------------------------------------------
// ListTenants — GET /api/v1/tenants
// ---------------------------------------------------------------------------

func (h *TenantHandler) ListTenants(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT id, name, status, created_at
		FROM tenants
		WHERE user_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC
	`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list tenants")
		log.Printf("ERROR: ListTenants query: %v", err)
		return
	}
	defer rows.Close()

	type tenantRow struct {
		ID        string `json:"id"`
		Name      string `json:"name"`
		Status    string `json:"status"`
		CreatedAt string `json:"created_at"`
	}

	var tenants []tenantRow
	for rows.Next() {
		var t tenantRow
		var createdAt time.Time
		if err := rows.Scan(&t.ID, &t.Name, &t.Status, &createdAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan tenant")
			log.Printf("ERROR: ListTenants scan: %v", err)
			return
		}
		t.CreatedAt = createdAt.Format(time.RFC3339)
		tenants = append(tenants, t)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to iterate tenants")
		log.Printf("ERROR: ListTenants rows err: %v", err)
		return
	}

	if tenants == nil {
		tenants = []tenantRow{} // return [] not null
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"tenants": tenants,
		"count":   len(tenants),
	})
}

// ---------------------------------------------------------------------------
// GetTenant — GET /api/v1/tenants/{id}
// ---------------------------------------------------------------------------

func (h *TenantHandler) GetTenant(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	var name, status, ownerID string
	var createdAt time.Time
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id, name, status, created_at
		FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&ownerID, &name, &status, &createdAt)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}

	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"id":         tenantID,
		"name":       name,
		"status":     status,
		"created_at": createdAt.Format(time.RFC3339),
	})
}

// ---------------------------------------------------------------------------
// UpdateTenant — PATCH /api/v1/tenants/{id}
// ---------------------------------------------------------------------------

type updateTenantRequest struct {
	Name *string `json:"name,omitempty"`
}

func (h *TenantHandler) UpdateTenant(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	// Verify ownership.
	var ownerID string
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&ownerID)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}
	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	var req updateTenantRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.Name == nil || *req.Name == "" {
		writeError(w, http.StatusBadRequest, "at least one field (name) must be provided")
		return
	}

	if err := validateTenantName(*req.Name); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	_, err = h.pool.Exec(r.Context(), `
		UPDATE tenants SET name = $1, updated_at = NOW() WHERE id = $2
	`, *req.Name, tenantID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update tenant")
		log.Printf("ERROR: UpdateTenant: %v", err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"id":   tenantID,
		"name": *req.Name,
	})
}

// ---------------------------------------------------------------------------
// DeleteTenant — DELETE /api/v1/tenants/{id}
// ---------------------------------------------------------------------------

func (h *TenantHandler) DeleteTenant(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	// Verify ownership.
	var ownerID string
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&ownerID)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}
	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	// Soft-delete: set deleted_at + status = 'deleted'.
	_, err = h.pool.Exec(r.Context(), `
		UPDATE tenants SET deleted_at = NOW(), status = 'deleted', updated_at = NOW() WHERE id = $1
	`, tenantID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete tenant")
		log.Printf("ERROR: DeleteTenant: %v", err)
		return
	}

	audit.Log(r.Context(), h.pool, userID, tenantID, "tenant.delete", r)
	w.WriteHeader(http.StatusNoContent)
}

// ---------------------------------------------------------------------------
// CreateAPIKey — POST /api/v1/tenants/{id}/api-keys
// ---------------------------------------------------------------------------

type createAPIKeyRequest struct {
	Name            string `json:"name"`
	ExpiresInDays   *int   `json:"expires_in_days,omitempty"` // 30, 90, 365, or omit / null = never
}

func (h *TenantHandler) CreateAPIKey(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	// Verify ownership.
	var ownerID string
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&ownerID)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}
	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	ok, err := h.emailVerified(r.Context(), userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to verify account state")
		return
	}
	if !ok {
		writeError(w, http.StatusForbidden, "verify your email before creating API keys")
		return
	}

	var req createAPIKeyRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if err := validateAPIKeyName(req.Name); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	var expiresAt any
	if req.ExpiresInDays != nil && *req.ExpiresInDays > 0 {
		d := *req.ExpiresInDays
		if d != 30 && d != 90 && d != 365 {
			writeError(w, http.StatusBadRequest, "expires_in_days must be one of: 30, 90, 365, or omit for no expiry")
			return
		}
		t := time.Now().Add(time.Duration(d) * 24 * time.Hour)
		expiresAt = t
	}

	// Generate the raw API key via auth.GenerateAPIKey.
	rawKey, prefix, genErr := auth.GenerateAPIKey()
	if genErr != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate API key")
		log.Printf("ERROR: GenerateAPIKey: %v", genErr)
		return
	}
	keyHash := auth.HashAPIKey(rawKey)

	// Generate a short key ID for the database primary key.
	keyIDBuf := make([]byte, 16)
	if _, err := rand.Read(keyIDBuf); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate key ID")
		return
	}
	keyID := hex.EncodeToString(keyIDBuf)

	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO api_keys (id, tenant_id, name, key_prefix, key_hash, created_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, NOW(), $6)
	`, keyID, tenantID, req.Name, prefix, keyHash, expiresAt)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to store API key")
		log.Printf("ERROR: CreateAPIKey insert: %v", err)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"id":        keyID,
		"name":      req.Name,
		"key":       rawKey,
		"prefix":    prefix,
		"tenant_id": tenantID,
		"message":   "Store this key securely. It will not be shown again.",
	})
	audit.Log(r.Context(), h.pool, userID, tenantID, "api_key.create", r)
}

// ---------------------------------------------------------------------------
// ListAPIKeys — GET /api/v1/tenants/{id}/api-keys
// ---------------------------------------------------------------------------

func (h *TenantHandler) ListAPIKeys(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	// Verify ownership.
	var ownerID string
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&ownerID)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}
	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	rows, err := h.pool.Query(r.Context(), `
		SELECT id, name, key_prefix, created_at, last_used_at, revoked_at, expires_at
		FROM api_keys
		WHERE tenant_id = $1
		ORDER BY created_at DESC
	`, tenantID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list API keys")
		log.Printf("ERROR: ListAPIKeys query: %v", err)
		return
	}
	defer rows.Close()

	type apiKeyRow struct {
		ID         string  `json:"id"`
		Name       string  `json:"name"`
		Prefix     string  `json:"prefix"`
		CreatedAt  string  `json:"created_at"`
		LastUsedAt *string `json:"last_used_at"`
		RevokedAt  *string `json:"revoked_at"`
		ExpiresAt  *string `json:"expires_at,omitempty"`
	}

	var keys []apiKeyRow
	for rows.Next() {
		var k apiKeyRow
		var createdAt time.Time
		var lastUsed, revoked, expires *time.Time
		if err := rows.Scan(&k.ID, &k.Name, &k.Prefix, &createdAt, &lastUsed, &revoked, &expires); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan API key")
			log.Printf("ERROR: ListAPIKeys scan: %v", err)
			return
		}
		k.CreatedAt = createdAt.Format(time.RFC3339)
		if lastUsed != nil {
			s := lastUsed.Format(time.RFC3339)
			k.LastUsedAt = &s
		}
		if revoked != nil {
			s := revoked.Format(time.RFC3339)
			k.RevokedAt = &s
		}
		if expires != nil {
			s := expires.Format(time.RFC3339)
			k.ExpiresAt = &s
		}
		keys = append(keys, k)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to iterate API keys")
		return
	}

	if keys == nil {
		keys = []apiKeyRow{}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"api_keys": keys,
		"count":    len(keys),
	})
}

// ---------------------------------------------------------------------------
// RevokeAPIKey — DELETE /api/v1/tenants/{id}/api-keys/{keyID}
// ---------------------------------------------------------------------------

func (h *TenantHandler) RevokeAPIKey(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	keyID := r.PathValue("keyID")
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	// Verify ownership.
	var ownerID string
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&ownerID)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}
	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	// Soft-delete: set revoked_at instead of hard DELETE.
	tag, err := h.pool.Exec(r.Context(), `
		UPDATE api_keys SET revoked_at = NOW()
		WHERE id = $1 AND tenant_id = $2 AND revoked_at IS NULL
	`, keyID, tenantID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to revoke API key")
		log.Printf("ERROR: RevokeAPIKey: %v", err)
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "API key not found or already revoked")
		return
	}

	audit.Log(r.Context(), h.pool, userID, tenantID, "api_key.revoke", r)
	w.WriteHeader(http.StatusNoContent)
}

func (h *TenantHandler) emailVerified(ctx context.Context, userID string) (bool, error) {
	var t sql.NullTime
	err := h.pool.QueryRow(ctx, `SELECT email_verified_at FROM users WHERE id = $1`, userID).Scan(&t)
	if err != nil {
		return false, err
	}
	return t.Valid, nil
}
