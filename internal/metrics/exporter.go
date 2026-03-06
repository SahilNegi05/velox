// Package metrics — exporter.go
//
// Purpose:
//
//	This file exposes the in-memory metrics collected by MetricsCollector in
//	Prometheus text format (exposition format 0.0.4).  It implements
//	http.Handler so it can be mounted directly on any Go HTTP mux.
//
// What it does:
//   - PrometheusExporter — http.Handler that serialises all tenant metrics and
//     global business metrics on every scrape.
//   - Per-tenant counters — operations (get/set/del/expire/flush/error),
//     cache hit-ratio, storage gauges, network counters.
//   - Latency histogram   — valid Prometheus histogram with cumulative buckets,
//     _sum, and _count lines so Prometheus can compute
//     quantiles (p50/p95/p99) server-side.
//   - Business counters   — quota upgrades/downgrades, new/churned tenants
//     (global, not per-tenant).
//   - Scrape-duration     — self-monitoring gauge so alerting can detect slow
//     or hanging /metrics responses.
//
// Usage:
//
//	mux.Handle("GET /metrics", metrics.NewPrometheusExporter(collector))
//	(Protect the endpoint via network policy or IP allowlist, not auth tokens,
//	 because Prometheus scrapers do not send credentials by default.)
package metrics

import (
	"fmt"
	"net/http"
	"time"
)

// PrometheusExporter implements http.Handler and serialises metrics on scrape.
type PrometheusExporter struct {
	collector *MetricsCollector
}

// NewPrometheusExporter wires a MetricsCollector to a new PrometheusExporter.
func NewPrometheusExporter(collector *MetricsCollector) *PrometheusExporter {
	return &PrometheusExporter{collector: collector}
}

// ServeHTTP writes all metrics in Prometheus text format (version 0.0.4).
func (pe *PrometheusExporter) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	start := time.Now()

	w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")

	// -----------------------------------------------------------------------
	// Operation counters
	// -----------------------------------------------------------------------
	fmt.Fprintln(w, "# HELP redis_operations_total Cumulative cache operations by tenant and type.")
	fmt.Fprintln(w, "# TYPE redis_operations_total counter")

	// -----------------------------------------------------------------------
	// Cache hit-ratio
	// -----------------------------------------------------------------------
	fmt.Fprintln(w, "# HELP redis_cache_hit_ratio Ratio of cache hits to total lookups (0–1).")
	fmt.Fprintln(w, "# TYPE redis_cache_hit_ratio gauge")

	// -----------------------------------------------------------------------
	// Latency histogram
	// -----------------------------------------------------------------------
	fmt.Fprintln(w, "# HELP redis_operation_duration_microseconds Latency histogram of cache operations.")
	fmt.Fprintln(w, "# TYPE redis_operation_duration_microseconds histogram")

	// -----------------------------------------------------------------------
	// Storage gauges
	// -----------------------------------------------------------------------
	fmt.Fprintln(w, "# HELP redis_memory_bytes Current memory usage in bytes per tenant.")
	fmt.Fprintln(w, "# TYPE redis_memory_bytes gauge")

	fmt.Fprintln(w, "# HELP redis_peak_memory_bytes Peak memory usage in bytes per tenant.")
	fmt.Fprintln(w, "# TYPE redis_peak_memory_bytes gauge")

	fmt.Fprintln(w, "# HELP redis_keys_total Current number of keys per tenant.")
	fmt.Fprintln(w, "# TYPE redis_keys_total gauge")

	// -----------------------------------------------------------------------
	// Network counters
	// -----------------------------------------------------------------------
	fmt.Fprintln(w, "# HELP redis_bytes_in_total Cumulative bytes received from clients per tenant.")
	fmt.Fprintln(w, "# TYPE redis_bytes_in_total counter")

	fmt.Fprintln(w, "# HELP redis_bytes_out_total Cumulative bytes sent to clients per tenant.")
	fmt.Fprintln(w, "# TYPE redis_bytes_out_total counter")

	// -----------------------------------------------------------------------
	// Per-tenant metric values
	// -----------------------------------------------------------------------
	pe.collector.RangeTenants(func(tenantID string, m *TenantMetrics) bool {
		t := tenantID // capture for closure safety

		// -- Operation counters --
		fmt.Fprintf(w, "redis_operations_total{tenant=%q,operation=\"get\"} %d\n", t, m.GetOps.Load())
		fmt.Fprintf(w, "redis_operations_total{tenant=%q,operation=\"set\"} %d\n", t, m.SetOps.Load())
		fmt.Fprintf(w, "redis_operations_total{tenant=%q,operation=\"del\"} %d\n", t, m.DelOps.Load())
		fmt.Fprintf(w, "redis_operations_total{tenant=%q,operation=\"error\"} %d\n", t, m.ErrorOps.Load())

		// -- Cache hit ratio --
		hits := m.HitOps.Load()
		misses := m.MissOps.Load()
		total := hits + misses
		hitRatio := 0.0
		if total > 0 {
			hitRatio = float64(hits) / float64(total)
		}
		fmt.Fprintf(w, "redis_cache_hit_ratio{tenant=%q} %g\n", t, hitRatio)

		// -- Latency histogram (cumulative buckets + _sum + _count) --
		h := m.LatencyBuckets
		cumulative := int64(0)
		for i, bound := range latencyBucketBounds {
			cumulative += h.buckets[i].Load()
			fmt.Fprintf(w,
				"redis_operation_duration_microseconds_bucket{tenant=%q,le=\"%g\"} %d\n",
				t, float64(bound.Microseconds()), cumulative,
			)
		}
		// Overflow bucket (+Inf) — cumulative total of all observations.
		cumulative += h.buckets[numLatencyBuckets-1].Load()
		fmt.Fprintf(w, "redis_operation_duration_microseconds_bucket{tenant=%q,le=\"+Inf\"} %d\n", t, cumulative)
		fmt.Fprintf(w, "redis_operation_duration_microseconds_sum{tenant=%q} %d\n", t, h.sum.Load())
		fmt.Fprintf(w, "redis_operation_duration_microseconds_count{tenant=%q} %d\n", t, h.count.Load())

		// -- Storage gauges --
		fmt.Fprintf(w, "redis_memory_bytes{tenant=%q} %d\n", t, m.CurrentMemory.Load())
		fmt.Fprintf(w, "redis_peak_memory_bytes{tenant=%q} %d\n", t, m.PeakMemory.Load())
		fmt.Fprintf(w, "redis_keys_total{tenant=%q} %d\n", t, m.CurrentKeys.Load())

		// -- Network counters --
		fmt.Fprintf(w, "redis_bytes_in_total{tenant=%q} %d\n", t, m.BytesIn.Load())
		fmt.Fprintf(w, "redis_bytes_out_total{tenant=%q} %d\n", t, m.BytesOut.Load())

		return true
	})

	// -----------------------------------------------------------------------
	// Global business metrics (not per-tenant)
	// -----------------------------------------------------------------------
	b := pe.collector.business

	fmt.Fprintln(w, "# HELP go_cache_quota_upgrades_total Tenants that upgraded their plan after hitting a limit.")
	fmt.Fprintln(w, "# TYPE go_cache_quota_upgrades_total counter")
	fmt.Fprintf(w, "go_cache_quota_upgrades_total %d\n", b.QuotaUpgrades.Load())

	fmt.Fprintln(w, "# HELP go_cache_quota_downgrades_total Tenants that downgraded their plan.")
	fmt.Fprintln(w, "# TYPE go_cache_quota_downgrades_total counter")
	fmt.Fprintf(w, "go_cache_quota_downgrades_total %d\n", b.QuotaDowngrades.Load())

	fmt.Fprintln(w, "# HELP go_cache_new_tenants_total Tenants created since process start.")
	fmt.Fprintln(w, "# TYPE go_cache_new_tenants_total counter")
	fmt.Fprintf(w, "go_cache_new_tenants_total %d\n", b.NewTenants.Load())

	fmt.Fprintln(w, "# HELP go_cache_churned_tenants_total Tenants that cancelled since process start.")
	fmt.Fprintln(w, "# TYPE go_cache_churned_tenants_total counter")
	fmt.Fprintf(w, "go_cache_churned_tenants_total %d\n", b.ChurnedTenants.Load())

	// -----------------------------------------------------------------------
	// Scrape-duration self-monitoring gauge
	// -----------------------------------------------------------------------
	elapsed := time.Since(start).Seconds()
	fmt.Fprintln(w, "# HELP go_cache_scrape_duration_seconds Time taken to serialize all metrics.")
	fmt.Fprintln(w, "# TYPE go_cache_scrape_duration_seconds gauge")
	fmt.Fprintf(w, "go_cache_scrape_duration_seconds %g\n", elapsed)
}
