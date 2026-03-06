package billing

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// UsageReport contains aggregated metrics over a billing period.
type UsageReport struct {
	TenantID    string
	PeriodStart time.Time
	PeriodEnd   time.Time
	TotalOps    int64
	PeakMemory  int64
	AvgMemory   float64
	PeakKeys    int64
}

// UsageCalculator computes billable usage from historical metrics snapshots.
type UsageCalculator struct {
	pool *pgxpool.Pool
	// Used for metrics caching
}

// NewUsageCalculator creates a new calculator backed by a db pool.
// It should be initialized with a read-replica connection if available.
func NewUsageCalculator(pool *pgxpool.Pool) *UsageCalculator {
	return &UsageCalculator{
		pool: pool,
	}
}

// CalculateMonthlyUsage calculates usage for a full calendar month.
func (uc *UsageCalculator) CalculateMonthlyUsage(ctx context.Context, tenantID string, month time.Time) (*UsageReport, error) {
	start := time.Date(month.Year(), month.Month(), 1, 0, 0, 0, 0, time.UTC)
	end := start.AddDate(0, 1, 0)
	return uc.CalculatePeriodUsage(ctx, tenantID, start, end)
}

// CalculatePeriodUsage computes metrics for an arbitrary period.
func (uc *UsageCalculator) CalculatePeriodUsage(ctx context.Context, tenantID string, from, to time.Time) (*UsageReport, error) {
	if !from.Before(to) {
		return nil, errors.New("invalid period: start time must be before end time")
	}

	queryCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	// Ops is MAX - MIN because it's a cumulative counter.
	// The delta gives operations executed in the specified window.
	// COALESCE prevents NULLs when a tenant has no snapshots.
	query := `
		SELECT
			COALESCE(MAX(total_ops) - MIN(total_ops), 0) AS total_ops,
			COALESCE(MAX(current_memory), 0)             AS peak_memory,
			COALESCE(AVG(current_memory), 0)             AS avg_memory,
			COALESCE(MAX(current_keys), 0)               AS peak_keys
		FROM metrics_snapshots
		WHERE tenant_id = $1
		  AND captured_at BETWEEN $2 AND $3
	`

	report := &UsageReport{
		TenantID:    tenantID,
		PeriodStart: from,
		PeriodEnd:   to,
	}

	err := uc.pool.QueryRow(queryCtx, query, tenantID, from, to).Scan(
		&report.TotalOps,
		&report.PeakMemory,
		&report.AvgMemory,
		&report.PeakKeys,
	)
	if err != nil {
		return nil, err
	}

	return report, nil
}
