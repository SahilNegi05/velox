// Package metrics — storage.go
//
// Purpose:
//
//	This file owns the persistence of in-memory metrics to PostgreSQL.
//	It runs a background goroutine (FlushLoop) that periodically sweeps all
//	tenant metrics and writes them to the database using an efficient batch
//	copy (pgx.CopyFrom). It also handles data retention (90-day cleanup).
package metrics

import (
	"context"
	"log"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// MetricsStorage periodically flushes in-memory metrics to PostgreSQL.
type MetricsStorage struct {
	pool     *pgxpool.Pool
	interval time.Duration
}

// NewMetricsStorage creates a new MetricsStorage.
// It requires a valid pgxpool and a positive flush interval.
func NewMetricsStorage(pool *pgxpool.Pool, interval time.Duration) *MetricsStorage {
	if pool == nil {
		panic("metrics: NewMetricsStorage requires a non-nil pgxpool")
	}
	if interval <= 0 {
		panic("metrics: NewMetricsStorage interval must be > 0")
	}
	return &MetricsStorage{
		pool:     pool,
		interval: interval,
	}
}

// FlushLoop runs in a goroutine and periodically flushes metrics to the db.
func (ms *MetricsStorage) FlushLoop(ctx context.Context, collector *MetricsCollector) {
	ticker := time.NewTicker(ms.interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			// Final flush before shutdown
			flushCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()
			ms.flush(flushCtx, collector)
			return
		case <-ticker.C:
			ms.flush(ctx, collector)
		}
	}
}

type tenantRow struct {
	tenantID      string
	totalOps      int64
	getOps        int64
	setOps        int64
	delOps        int64
	errorOps      int64
	currentMemory int64
	currentKeys   int64
	connections   int32 // placeholder for active connections
	p50Latency    int32 // microseconds
	p95Latency    int32 // microseconds
	p99Latency    int32 // microseconds
	bytesIn       int64
	bytesOut      int64
}

func (ms *MetricsStorage) flush(ctx context.Context, collector *MetricsCollector) {
	var rows []tenantRow

	collector.RangeTenants(func(tenantID string, m *TenantMetrics) bool {
		r := tenantRow{
			tenantID:      tenantID,
			totalOps:      m.TotalOps.Load(),
			getOps:        m.GetOps.Load(),
			setOps:        m.SetOps.Load(),
			delOps:        m.DelOps.Load(),
			errorOps:      m.ErrorOps.Load(),
			currentMemory: m.CurrentMemory.Load(),
			currentKeys:   m.CurrentKeys.Load(),
			connections:   0, // TODO: Replace with real active-connection count from TenantMetrics
			p50Latency:    int32(m.LatencyBuckets.Percentile(0.50).Microseconds()),
			p95Latency:    int32(m.LatencyBuckets.Percentile(0.95).Microseconds()),
			p99Latency:    int32(m.LatencyBuckets.Percentile(0.99).Microseconds()),
			bytesIn:       m.BytesIn.Load(),
			bytesOut:      m.BytesOut.Load(),
		}
		rows = append(rows, r)
		return true
	})

	if len(rows) == 0 {
		return
	}

	// Use pgx.CopyFrom to efficiently batch INSERT all rows in one round-trip.
	_, err := ms.pool.CopyFrom(
		ctx,
		pgx.Identifier{"metrics_snapshots"},
		[]string{
			"tenant_id", "total_ops", "get_ops", "set_ops", "del_ops", "error_ops",
			"current_memory", "current_keys", "connections",
			"p50_latency", "p95_latency", "p99_latency",
			"bytes_in", "bytes_out",
		},
		pgx.CopyFromSlice(len(rows), func(i int) ([]any, error) {
			r := rows[i]
			return []any{
				r.tenantID, r.totalOps, r.getOps, r.setOps, r.delOps, r.errorOps,
				r.currentMemory, r.currentKeys, r.connections,
				r.p50Latency, r.p95Latency, r.p99Latency,
				r.bytesIn, r.bytesOut,
			}, nil
		}),
	)

	if err != nil {
		log.Printf("[ERROR] metrics: failed to flush %d tenant rows to DB: %v", len(rows), err)
		// We log the error instead of panicking or discarding.
		return
	}

	// Retention cleanup
	// DELETE all records older than 90 days.
	cleanupQuery := `DELETE FROM metrics_snapshots WHERE captured_at < NOW() - INTERVAL '90 days'`
	_, cleanupErr := ms.pool.Exec(ctx, cleanupQuery)
	if cleanupErr != nil && cleanupErr != context.Canceled {
		log.Printf("[ERROR] metrics: failed to run retention cleanup: %v", cleanupErr)
	}
}
