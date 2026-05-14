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

// GetMetrics returns the latest flushed snapshot for the requested tenant.
// The cache server (separate process) writes to metrics_snapshots every 30s
// via MetricsStorage.FlushLoop; we read the most-recent row here.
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

	// Read the latest snapshot row written by the cache server's FlushLoop.
	type snap struct {
		totalOps      int64
		getOps        int64
		setOps        int64
		delOps        int64
		errorOps      int64
		currentMemory int64
		currentKeys   int64
		p50           int64
		p95           int64
		p99           int64
		bytesIn       int64
		bytesOut      int64
	}
	var s snap
	err = h.pool.QueryRow(r.Context(), `
		SELECT
			total_ops, get_ops, set_ops, del_ops, error_ops,
			current_memory, current_keys,
			p50_latency, p95_latency, p99_latency,
			bytes_in, bytes_out
		FROM metrics_snapshots
		WHERE tenant_id = $1
		ORDER BY captured_at DESC
		LIMIT 1
	`, tenantID).Scan(
		&s.totalOps, &s.getOps, &s.setOps, &s.delOps, &s.errorOps,
		&s.currentMemory, &s.currentKeys,
		&s.p50, &s.p95, &s.p99,
		&s.bytesIn, &s.bytesOut,
	)
	if err != nil {
		// No snapshot yet — return zeros rather than 500.
		log.Printf("INFO: GetMetrics no snapshot for tenant %s: %v", tenantID, err)
		writeJSON(w, http.StatusOK, map[string]any{
			"total_ops": 0, "get_ops": 0, "set_ops": 0, "del_ops": 0,
			"error_ops": 0, "hit_ratio": 0.0,
			"p50_latency_us": 0, "p95_latency_us": 0, "p99_latency_us": 0,
			"current_memory": 0, "peak_memory": 0,
			"current_keys": 0, "peak_keys": 0,
			"bytes_in": 0, "bytes_out": 0,
		})
		return
	}

	// hit_ratio: derive from get_ops vs (get_ops + missed gets).
	// The snapshots table stores total_ops / get_ops / error_ops but not
	// hit/miss split. Approximate: hit_ratio = (get_ops - error_ops) / get_ops.
	hitRatio := 0.0
	if s.getOps > 0 {
		hits := s.getOps - s.errorOps
		if hits < 0 {
			hits = 0
		}
		hitRatio = float64(hits) / float64(s.getOps)
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"total_ops":      s.totalOps,
		"get_ops":        s.getOps,
		"set_ops":        s.setOps,
		"del_ops":        s.delOps,
		"error_ops":      s.errorOps,
		"hit_ratio":      hitRatio,
		"p50_latency_us": s.p50,
		"p95_latency_us": s.p95,
		"p99_latency_us": s.p99,
		"current_memory": s.currentMemory,
		"peak_memory":    s.currentMemory, // snapshots don't track peak separately
		"current_keys":   s.currentKeys,
		"peak_keys":      s.currentKeys,
		"bytes_in":       s.bytesIn,
		"bytes_out":      s.bytesOut,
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

	// normalizedRow is the unified shape the frontend MetricsHistoryRow type expects.
	type normalizedRow struct {
		Bucket       string `json:"bucket"`
		TotalOps     int64  `json:"total_ops"`
		HitOps       int64  `json:"hit_ops"`
		MissOps      int64  `json:"miss_ops"`
		ErrorOps     int64  `json:"error_ops"`
		AvgLatencyUs int64  `json:"avg_latency_us"`
		P95LatencyUs int64  `json:"p95_latency_us"`
		PeakMemory   int64  `json:"peak_memory"`
		PeakKeys     int64  `json:"peak_keys"`
	}

	var normalized []normalizedRow

	switch granularity {
	case "hourly":
		raw, e := h.storage.HourlySummary(r.Context(), tenantID, from, to)
		if e != nil {
			err = e
		} else {
			for _, r := range raw {
				normalized = append(normalized, normalizedRow{
					Bucket:       r.Hour.UTC().Format(time.RFC3339),
					TotalOps:     r.OpsDelta,
					HitOps:       r.OpsDelta, // best-effort: no hit/miss split in aggregates
					AvgLatencyUs: r.AvgP95,
					P95LatencyUs: r.AvgP95,
					PeakMemory:   r.PeakMemory,
					PeakKeys:     r.PeakKeys,
				})
			}
		}
	case "daily":
		raw, e := h.storage.DailySummary(r.Context(), tenantID, from, to)
		if e != nil {
			err = e
		} else {
			for _, r := range raw {
				normalized = append(normalized, normalizedRow{
					Bucket:       r.Day.UTC().Format(time.RFC3339),
					TotalOps:     r.OpsDelta,
					HitOps:       r.OpsDelta,
					AvgLatencyUs: r.AvgP95,
					P95LatencyUs: r.AvgP95,
					PeakMemory:   r.PeakMemory,
					PeakKeys:     r.PeakKeys,
				})
			}
		}
	case "weekly":
		raw, e := h.storage.WeeklySummary(r.Context(), tenantID, from, to)
		if e != nil {
			err = e
		} else {
			for _, r := range raw {
				normalized = append(normalized, normalizedRow{
					Bucket:       r.Week.UTC().Format(time.RFC3339),
					TotalOps:     r.OpsDelta,
					HitOps:       r.OpsDelta,
					AvgLatencyUs: r.AvgP95,
					P95LatencyUs: r.AvgP95,
					PeakMemory:   r.PeakMemory,
					PeakKeys:     r.PeakKeys,
				})
			}
		}
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to fetch metrics history")
		log.Printf("ERROR: GetMetricsHistory %s: %v", granularity, err)
		return
	}

	// Ensure we never return null for rows — an empty slice serialises as [].
	if normalized == nil {
		normalized = []normalizedRow{}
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
		"rows":        normalized,
	})
}
