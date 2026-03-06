package handlers

// Package handlers — metrics.go
//
// Purpose:
//   HTTP handlers that surface real-time and historical metrics for a tenant
//   to the web dashboard and CLI tool.

import (
	"ByteJar/internal/api/middleware"
	"ByteJar/internal/metrics"
	"crypto/sha256"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// ---------------------------------------------------------------------------
// MetricsHandler
// ---------------------------------------------------------------------------

// MetricsHandler wraps the metrics collector, aggregator storage, and DB pool.
type MetricsHandler struct {
	collector *metrics.MetricsCollector
	storage   *metrics.MetricsStorage
	pool      *pgxpool.Pool
}

// NewMetricsHandler constructs a MetricsHandler.
func NewMetricsHandler(collector *metrics.MetricsCollector, storage *metrics.MetricsStorage, pool *pgxpool.Pool) *MetricsHandler {
	return &MetricsHandler{
		collector: collector,
		storage:   storage,
		pool:      pool,
	}
}

// ---------------------------------------------------------------------------
// GetMetrics — GET /api/v1/tenants/{id}/metrics
// ---------------------------------------------------------------------------

// GetMetrics returns a live point-in-time snapshot for the requested tenant.
func (h *MetricsHandler) GetMetrics(w http.ResponseWriter, r *http.Request) {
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

	m := h.collector.GetTenantMetrics(tenantID)

	// Compute hit ratio.
	hits := m.HitOps.Load()
	misses := m.MissOps.Load()
	total := hits + misses
	hitRatio := 0.0
	if total > 0 {
		hitRatio = float64(hits) / float64(total)
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"total_ops":      m.TotalOps.Load(),
		"get_ops":        m.GetOps.Load(),
		"set_ops":        m.SetOps.Load(),
		"del_ops":        m.DelOps.Load(),
		"error_ops":      m.ErrorOps.Load(),
		"hit_ratio":      hitRatio,
		"p50_latency_us": m.LatencyBuckets.Percentile(0.50).Microseconds(),
		"p95_latency_us": m.LatencyBuckets.Percentile(0.95).Microseconds(),
		"p99_latency_us": m.LatencyBuckets.Percentile(0.99).Microseconds(),
		"current_memory": m.CurrentMemory.Load(),
		"peak_memory":    m.PeakMemory.Load(),
		"current_keys":   m.CurrentKeys.Load(),
		"peak_keys":      m.PeakKeys.Load(),
		"bytes_in":       m.BytesIn.Load(),
		"bytes_out":      m.BytesOut.Load(),
	})
}

// ---------------------------------------------------------------------------
// GetMetricsHistory — GET /api/v1/tenants/{id}/metrics/history
// ---------------------------------------------------------------------------

// maxHistoryRange is the maximum range for history queries (90 days).
const maxHistoryRange = 90 * 24 * time.Hour

// GetMetricsHistory returns aggregated historical rows for charting.
// Query params:
//
//	granularity = "hourly" | "daily" | "weekly"  (default: "hourly")
//	from        = RFC 3339 timestamp              (default: 24h ago)
//	to          = RFC 3339 timestamp              (default: now)
func (h *MetricsHandler) GetMetricsHistory(w http.ResponseWriter, r *http.Request) {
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

	// Parse query params.
	granularity := r.URL.Query().Get("granularity")
	if granularity == "" {
		granularity = "hourly"
	}
	validGranularities := map[string]bool{"hourly": true, "daily": true, "weekly": true}
	if !validGranularities[granularity] {
		writeError(w, http.StatusBadRequest, "granularity must be one of: hourly, daily, weekly")
		return
	}

	now := time.Now().UTC()
	from := now.Add(-24 * time.Hour)
	to := now

	if raw := r.URL.Query().Get("from"); raw != "" {
		parsed, err := time.Parse(time.RFC3339, raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, "from must be a valid RFC 3339 timestamp")
			return
		}
		from = parsed
	}
	if raw := r.URL.Query().Get("to"); raw != "" {
		parsed, err := time.Parse(time.RFC3339, raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, "to must be a valid RFC 3339 timestamp")
			return
		}
		to = parsed
	}

	if !from.Before(to) {
		writeError(w, http.StatusBadRequest, "from must be before to")
		return
	}
	if to.Sub(from) > maxHistoryRange {
		writeError(w, http.StatusBadRequest, "maximum history range is 90 days")
		return
	}

	// Route to the correct aggregator method.
	var rows any
	switch granularity {
	case "hourly":
		rows, err = h.storage.HourlySummary(r.Context(), tenantID, from, to)
	case "daily":
		rows, err = h.storage.DailySummary(r.Context(), tenantID, from, to)
	case "weekly":
		rows, err = h.storage.WeeklySummary(r.Context(), tenantID, from, to)
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to fetch metrics history")
		log.Printf("ERROR: GetMetricsHistory %s: %v", granularity, err)
		return
	}

	// ETag caching: historical data doesn't change retroactively.
	etagInput := fmt.Sprintf("%s:%s:%s:%s", tenantID, granularity, from.Format(time.RFC3339), to.Format(time.RFC3339))
	etag := fmt.Sprintf(`"%x"`, sha256.Sum256([]byte(etagInput)))
	w.Header().Set("ETag", etag)

	if match := r.Header.Get("If-None-Match"); match == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"granularity": granularity,
		"rows":        rows,
	})
}
