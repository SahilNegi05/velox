// Package metrics — aggregator.go
//
// Purpose:
//
//	This file owns the READ side of the metrics pipeline. Once in-memory
//	metrics have been flushed to the metrics_snapshots table (see storage.go),
//	the functions here query that table and return pre-aggregated summaries
//	that the dashboard and billing service can consume directly.
//
// What it does:
//   - HourlySummary  — one data-point per hour; used by the real-time 24-hour
//     dashboard view.
//   - DailySummary   — one data-point per calendar day; used by the 30-day
//     trend dashboard.
//   - WeeklySummary  — one data-point per ISO calendar week; used by the
//     90-day / quarterly billing dashboard.
//   - TenantUsageSince — lightweight billing helper that returns total ops and
//     average p99 latency since a given timestamp (typically
//     the start of the current billing period).
//
// All methods apply a 5-second query timeout on top of the caller's context so
// a slow Postgres node can never block an HTTP handler indefinitely.
package metrics

import (
	"context"
	"fmt"
	"time"
)

// queryTimeout caps every dashboard / billing query so a slow Postgres node
// cannot block an HTTP handler indefinitely. The caller's context deadline is
// also respected (whichever is stricter wins).
const queryTimeout = 5 * time.Second

// ---------------------------------------------------------------------------
// Row types returned by the aggregation methods.
// ---------------------------------------------------------------------------

// HourlyRow is one data-point per hour for a given tenant.
type HourlyRow struct {
	Hour       time.Time
	OpsDelta   int64 // MAX(total_ops) - MIN(total_ops) within the hour
	AvgP95     int64 // average p95 latency in microseconds
	PeakMemory int64 // peak memory usage in bytes
	PeakKeys   int64 // peak key count
}

// DailyRow is one data-point per calendar day for a given tenant.
type DailyRow struct {
	Day        time.Time
	OpsDelta   int64
	AvgP95     int64
	PeakMemory int64
	PeakKeys   int64
}

// WeeklyRow is one data-point per ISO calendar week for a given tenant.
type WeeklyRow struct {
	Week       time.Time
	OpsDelta   int64
	AvgP95     int64
	PeakMemory int64
	PeakKeys   int64
}

// ---------------------------------------------------------------------------
// HourlySummary — one row per hour between from and to.
// ---------------------------------------------------------------------------

// HourlySummary returns per-hour aggregates for tenantID in [from, to).
// Used by the real-time dashboard (24-hour view).
func (ms *MetricsStorage) HourlySummary(ctx context.Context, tenantID string, from, to time.Time) ([]HourlyRow, error) {
	if !from.Before(to) {
		return nil, fmt.Errorf("aggregator: from (%v) must be before to (%v)", from, to)
	}

	ctx, cancel := context.WithTimeout(ctx, queryTimeout)
	defer cancel()

	const query = `
		SELECT
			date_trunc('hour', captured_at)  AS hour,
			MAX(total_ops) - MIN(total_ops)  AS ops_delta,
			AVG(p95_latency)::BIGINT         AS avg_p95,
			MAX(current_memory)              AS peak_memory,
			MAX(current_keys)                AS peak_keys
		FROM metrics_snapshots
		WHERE tenant_id = $1
		  AND captured_at BETWEEN $2 AND $3
		GROUP BY hour
		ORDER BY hour ASC
	`

	rows, err := ms.pool.Query(ctx, query, tenantID, from, to)
	if err != nil {
		return nil, fmt.Errorf("aggregator: HourlySummary query: %w", err)
	}
	defer rows.Close()

	var result []HourlyRow
	for rows.Next() {
		var hr HourlyRow
		if err := rows.Scan(&hr.Hour, &hr.OpsDelta, &hr.AvgP95, &hr.PeakMemory, &hr.PeakKeys); err != nil {
			return nil, fmt.Errorf("aggregator: HourlySummary scan: %w", err)
		}
		result = append(result, hr)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("aggregator: HourlySummary rows: %w", err)
	}

	return result, nil
}

// ---------------------------------------------------------------------------
// DailySummary — one row per calendar day between from and to.
// ---------------------------------------------------------------------------

// DailySummary returns per-day aggregates for tenantID in [from, to).
// Used by the 30-day dashboard view.
func (ms *MetricsStorage) DailySummary(ctx context.Context, tenantID string, from, to time.Time) ([]DailyRow, error) {
	if !from.Before(to) {
		return nil, fmt.Errorf("aggregator: from (%v) must be before to (%v)", from, to)
	}

	ctx, cancel := context.WithTimeout(ctx, queryTimeout)
	defer cancel()

	const query = `
		SELECT
			date_trunc('day', captured_at)   AS day,
			MAX(total_ops) - MIN(total_ops)  AS ops_delta,
			AVG(p95_latency)::BIGINT         AS avg_p95,
			MAX(current_memory)              AS peak_memory,
			MAX(current_keys)                AS peak_keys
		FROM metrics_snapshots
		WHERE tenant_id = $1
		  AND captured_at BETWEEN $2 AND $3
		GROUP BY day
		ORDER BY day ASC
	`

	rows, err := ms.pool.Query(ctx, query, tenantID, from, to)
	if err != nil {
		return nil, fmt.Errorf("aggregator: DailySummary query: %w", err)
	}
	defer rows.Close()

	var result []DailyRow
	for rows.Next() {
		var dr DailyRow
		if err := rows.Scan(&dr.Day, &dr.OpsDelta, &dr.AvgP95, &dr.PeakMemory, &dr.PeakKeys); err != nil {
			return nil, fmt.Errorf("aggregator: DailySummary scan: %w", err)
		}
		result = append(result, dr)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("aggregator: DailySummary rows: %w", err)
	}

	return result, nil
}

// ---------------------------------------------------------------------------
// WeeklySummary — one row per ISO calendar week between from and to.
// ---------------------------------------------------------------------------

// WeeklySummary returns per-week aggregates for tenantID in [from, to).
// Used by the 90-day / quarterly billing dashboard.
func (ms *MetricsStorage) WeeklySummary(ctx context.Context, tenantID string, from, to time.Time) ([]WeeklyRow, error) {
	if !from.Before(to) {
		return nil, fmt.Errorf("aggregator: from (%v) must be before to (%v)", from, to)
	}

	ctx, cancel := context.WithTimeout(ctx, queryTimeout)
	defer cancel()

	const query = `
		SELECT
			date_trunc('week', captured_at)  AS week,
			MAX(total_ops) - MIN(total_ops)  AS ops_delta,
			AVG(p95_latency)::BIGINT         AS avg_p95,
			MAX(current_memory)              AS peak_memory,
			MAX(current_keys)                AS peak_keys
		FROM metrics_snapshots
		WHERE tenant_id = $1
		  AND captured_at BETWEEN $2 AND $3
		GROUP BY week
		ORDER BY week ASC
	`

	rows, err := ms.pool.Query(ctx, query, tenantID, from, to)
	if err != nil {
		return nil, fmt.Errorf("aggregator: WeeklySummary query: %w", err)
	}
	defer rows.Close()

	var result []WeeklyRow
	for rows.Next() {
		var wr WeeklyRow
		if err := rows.Scan(&wr.Week, &wr.OpsDelta, &wr.AvgP95, &wr.PeakMemory, &wr.PeakKeys); err != nil {
			return nil, fmt.Errorf("aggregator: WeeklySummary scan: %w", err)
		}
		result = append(result, wr)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("aggregator: WeeklySummary rows: %w", err)
	}

	return result, nil
}

// ---------------------------------------------------------------------------
// TenantUsageSince — lightweight billing helper.
// ---------------------------------------------------------------------------

// TenantUsageSince returns the total operations and average p99 latency (in
// microseconds) for tenantID from since up to now. Callers typically pass the
// start of the current billing period as since.
func (ms *MetricsStorage) TenantUsageSince(ctx context.Context, tenantID string, since time.Time) (totalOps int64, avgP99 int64, err error) {
	ctx, cancel := context.WithTimeout(ctx, queryTimeout)
	defer cancel()

	const query = `
		SELECT
			COALESCE(MAX(total_ops) - MIN(total_ops), 0) AS total_ops,
			COALESCE(AVG(p99_latency)::BIGINT, 0)        AS avg_p99
		FROM metrics_snapshots
		WHERE tenant_id = $1
		  AND captured_at >= $2
	`

	row := ms.pool.QueryRow(ctx, query, tenantID, since)
	if err = row.Scan(&totalOps, &avgP99); err != nil {
		return 0, 0, fmt.Errorf("aggregator: TenantUsageSince scan: %w", err)
	}

	return totalOps, avgP99, nil
}
