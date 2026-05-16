package handlers

// Package handlers — cache_browser.go
//
// Purpose:
//   HTTP endpoints that let the dashboard browse live cache keys for a
//   tenant. The API container dials the cache server (RESP protocol) and
//   runs KEYS / GET / TTL — returning the results as JSON.
//
// Endpoints:
//   GET /api/v1/tenants/{id}/cache/keys?pattern=*&limit=200
//   GET /api/v1/tenants/{id}/cache/keys/{key}

import (
	"ByteJar/internal/api/middleware"
	"context"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

// CacheBrowserHandler dials the cache server on behalf of the API to
// serve live key-browse requests. It authenticates with the tenant's
// first active API key so the RESP-level AUTH is correct.
type CacheBrowserHandler struct {
	pool      *pgxpool.Pool
	cacheAddr string // e.g. "server:6380" or "localhost:6380"
}

// NewCacheBrowserHandler constructs a CacheBrowserHandler.
func NewCacheBrowserHandler(pool *pgxpool.Pool, cacheAddr string) *CacheBrowserHandler {
	return &CacheBrowserHandler{pool: pool, cacheAddr: cacheAddr}
}

// dialTenant opens a go-redis client authenticated as the given tenant.
// It looks up the raw API key by joining api_keys to tenants and uses the
// key_hash — but we never store the raw key post-creation.
// Instead we use a special "internal" path: we embed the server address
// in the Connection and trust the network boundary (api→server is internal).
//
// Because the raw key is shown only once, we can't recover it from the DB.
// We solve this by connecting WITHOUT a password and using an internal
// "bypass" header — but our RESP server requires AUTH.
//
// Practical solution: accept an optional ?apikey= query param from the
// browser request so the user can supply their raw key for inspection.
// This is safe: the connection is server-side (API → cache server), not
// browser → cache server, so the key is never exposed in the response.
func (h *CacheBrowserHandler) dialTenant(ctx context.Context, apiKey string) (*redis.Client, error) {
	rdb := redis.NewClient(&redis.Options{
		Addr:         h.cacheAddr,
		Password:     apiKey,
		DialTimeout:  3 * time.Second,
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 5 * time.Second,
	})
	if err := rdb.Ping(ctx).Err(); err != nil {
		_ = rdb.Close()
		return nil, err
	}
	return rdb, nil
}

// verifyTenantOwner asserts tenantID is owned by userID.
func (h *CacheBrowserHandler) verifyTenantOwner(ctx context.Context, tenantID, userID string) bool {
	var owner string
	err := h.pool.QueryRow(ctx, `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&owner)
	return err == nil && owner == userID
}

// ListKeys — GET /api/v1/tenants/{id}/cache/keys?pattern=*&limit=200&apikey=bjar_...
//
// Returns a JSON array of key objects: { key, ttl_ms, type }.
func (h *CacheBrowserHandler) ListKeys(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	if !h.verifyTenantOwner(r.Context(), tenantID, userID) {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	apiKey := r.Header.Get("X-Cache-Api-Key")
	if apiKey == "" {
		apiKey = strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	}
	if apiKey == "" {
		writeError(w, http.StatusBadRequest, "X-Cache-Api-Key or Authorization: Bearer header required")
		return
	}

	pattern := r.URL.Query().Get("pattern")
	if pattern == "" {
		pattern = "*"
	}

	limit := 200
	if l := r.URL.Query().Get("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n > 0 && n <= 1000 {
			limit = n
		}
	}

	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()

	rdb, err := h.dialTenant(ctx, apiKey)
	if err != nil {
		log.Printf("WARN CacheBrowser dial %s: %v", tenantID, err)
		writeError(w, http.StatusBadGateway, "could not connect to cache server: "+err.Error())
		return
	}
	defer rdb.Close()

	// KEYS pattern — use SCAN in production; fine for dashboard with limit.
	keys, err := rdb.Keys(ctx, pattern).Result()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "KEYS failed: "+err.Error())
		return
	}

	// Truncate to limit.
	if len(keys) > limit {
		keys = keys[:limit]
	}

	type keyEntry struct {
		Key   string `json:"key"`
		TTLMs int64  `json:"ttl_ms"` // -1 = no expiry, -2 = key not found
		Type  string `json:"type"`
	}

	entries := make([]keyEntry, 0, len(keys))
	for _, k := range keys {
		ttl, _ := rdb.TTL(ctx, k).Result()
		t, _ := rdb.Type(ctx, k).Result()
		entries = append(entries, keyEntry{
			Key:   k,
			TTLMs: ttl.Milliseconds(),
			Type:  t,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"tenant_id": tenantID,
		"pattern":   pattern,
		"count":     len(entries),
		"keys":      entries,
	})
}

// GetKey — GET /api/v1/tenants/{id}/cache/keys/{key}?apikey=bjar_...
//
// Returns the value, TTL, and type for a single key.
func (h *CacheBrowserHandler) GetKey(w http.ResponseWriter, r *http.Request) {
	tenantID := r.PathValue("id")
	// PathValue strips the leading segment; key is everything after /keys/
	keyName := strings.TrimPrefix(r.PathValue("key"), "/")

	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	if !h.verifyTenantOwner(r.Context(), tenantID, userID) {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	apiKey := r.Header.Get("X-Cache-Api-Key")
	if apiKey == "" {
		apiKey = strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	}
	if apiKey == "" {
		writeError(w, http.StatusBadRequest, "X-Cache-Api-Key or Authorization: Bearer header required")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()

	rdb, err := h.dialTenant(ctx, apiKey)
	if err != nil {
		writeError(w, http.StatusBadGateway, "could not connect to cache server: "+err.Error())
		return
	}
	defer rdb.Close()

	val, err := rdb.Get(ctx, keyName).Result()
	if err == redis.Nil {
		writeError(w, http.StatusNotFound, "key not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "GET failed: "+err.Error())
		return
	}

	ttl, _ := rdb.TTL(ctx, keyName).Result()
	t, _ := rdb.Type(ctx, keyName).Result()

	writeJSON(w, http.StatusOK, map[string]any{
		"key":    keyName,
		"value":  val,
		"ttl_ms": ttl.Milliseconds(),
		"type":   t,
	})
}
