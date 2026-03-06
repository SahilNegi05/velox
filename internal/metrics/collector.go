// Package metrics — collector.go
//
// Purpose:
//
//	This file owns the WRITE side of the in-memory metrics pipeline.
//	Every cache operation (Get, Set, Del, Expire, Flush) calls RecordOperation,
//	which atomically updates per-tenant counters, a latency histogram, and four
//	sliding time-windows (1 min, 5 min, 1 hour, 1 day).
//
// What it does:
//   - OperationType / constants — typed enum for cache operations.
//   - LatencyHistogram          — fixed-bucket histogram with Observe + Percentile.
//   - Bucket / TimeWindow       — ring-buffer sliding window with Stats().
//   - TenantMetrics             — all per-tenant counters/gauges in one struct.
//   - BusinessMetrics           — counters for revenue-impacting events.
//   - Analytics interface       — injectable event-tracking backend.
//   - MetricsCollector          — top-level object; owns getTenantMetrics,
//     RecordOperation, and business-event helpers.
//
// Design notes:
//
//	All hot-path counters use sync/atomic so RecordOperation is lock-free.
//	TimeWindow uses a sync.RWMutex only for the bucket-rotation write path.
//	MetricsCollector uses sync.Map so tenants can be added concurrently
//	without a global lock.
package metrics

import (
	"sync"
	"sync/atomic"
	"time"
)

// ---------------------------------------------------------------------------
// OperationType
// ---------------------------------------------------------------------------

// OperationType identifies which cache command was executed.
type OperationType int

const (
	OpGet    OperationType = iota // GET / MGET
	OpSet                         // SET / MSET / SETEX
	OpDel                         // DEL / UNLINK
	OpExpire                      // EXPIRE / PEXPIRE
	OpFlush                       // FLUSHDB / FLUSHALL
)

// ---------------------------------------------------------------------------
// LatencyHistogram
// ---------------------------------------------------------------------------

// latencyBucketBounds is the shared set of upper-bound durations used by both
// LatencyHistogram and the Prometheus exporter so they stay in sync.
var latencyBucketBounds = []time.Duration{
	1 * time.Millisecond,
	5 * time.Millisecond,
	10 * time.Millisecond,
	50 * time.Millisecond,
	100 * time.Millisecond,
	500 * time.Millisecond,
	1 * time.Second,
	// bucket[7] is an overflow bucket: everything > 1 s
}

const numLatencyBuckets = 8 // 7 bounds + 1 overflow

// LatencyHistogram is a lock-free, fixed-bucket histogram.
// All fields must not be copied after first use (atomic types).
type LatencyHistogram struct {
	buckets []atomic.Int64 // one cell per bound; index 7 = overflow
	sum     atomic.Int64   // cumulative microseconds across all observations
	count   atomic.Int64   // total number of Observe calls
}

// newLatencyHistogram allocates a fully-initialised histogram.
func newLatencyHistogram() *LatencyHistogram {
	return &LatencyHistogram{
		buckets: make([]atomic.Int64, numLatencyBuckets),
	}
}

// Observe records a single latency measurement into the histogram.
func (h *LatencyHistogram) Observe(duration time.Duration) {
	h.sum.Add(duration.Microseconds())
	h.count.Add(1)

	for i, bound := range latencyBucketBounds {
		if duration <= bound {
			h.buckets[i].Add(1)
			return
		}
	}
	// Overflow bucket — all observations > 1 s land here.
	h.buckets[numLatencyBuckets-1].Add(1)
}

// Percentile returns the estimated pth percentile (0 < p <= 1.0).
// When the histogram is empty it returns 0. When all observations are in the
// overflow bucket it returns an average computed from sum/count, which is a
// better approximation than hard-clamping to 1 s.
func (h *LatencyHistogram) Percentile(p float64) time.Duration {
	total := h.count.Load()
	if total == 0 {
		return 0
	}

	target := int64(float64(total) * p)
	if target == 0 {
		target = 1
	}

	cumulative := int64(0)
	for i, bound := range latencyBucketBounds {
		cumulative += h.buckets[i].Load()
		if cumulative >= target {
			return bound
		}
	}

	// All samples are in the overflow bucket — use the true average.
	avgMicros := h.sum.Load() / total
	return time.Duration(avgMicros) * time.Microsecond
}

// ---------------------------------------------------------------------------
// TimeWindow (sliding ring-buffer)
// ---------------------------------------------------------------------------

// Bucket is one time-slot inside a TimeWindow.
type Bucket struct {
	timestamp  time.Time
	ops        int64
	errors     int64
	latencySum int64 // microseconds
}

// WindowStats is the aggregated view of a TimeWindow returned by Stats().
type WindowStats struct {
	TotalOps     int64
	TotalErrors  int64
	TotalLatency int64 // microseconds
	AvgLatency   time.Duration
	ErrorRate    float64 // 0.0 – 1.0
}

// TimeWindow is a ring-buffer sliding-window counter.
type TimeWindow struct {
	window     time.Duration
	resolution time.Duration // slot width = window / numBuckets
	buckets    []Bucket
	current    int
	mu         sync.RWMutex
}

// NewTimeWindow creates a TimeWindow with the given window and per-slot
// resolution.  Panics if resolution <= 0 or window < resolution.
func NewTimeWindow(window, resolution time.Duration) *TimeWindow {
	if resolution <= 0 {
		panic("metrics: TimeWindow resolution must be > 0")
	}
	if window < resolution {
		panic("metrics: TimeWindow window must be >= resolution")
	}

	numBuckets := int(window / resolution)
	buckets := make([]Bucket, numBuckets)
	buckets[0].timestamp = time.Now()

	return &TimeWindow{
		window:     window,
		resolution: resolution,
		buckets:    buckets,
	}
}

// Record writes one operation into the correct time-slot, rotating stale
// buckets as needed.
func (tw *TimeWindow) Record(op OperationType, err error, duration time.Duration) {
	tw.mu.Lock()
	defer tw.mu.Unlock()

	now := time.Now()
	slotWidth := tw.window / time.Duration(len(tw.buckets))

	// Rotate ALL stale slots so we never serve data from old windows even
	// after a long period of inactivity.
	elapsed := now.Sub(tw.buckets[tw.current].timestamp)
	slotsToRotate := int(elapsed / slotWidth)
	if slotsToRotate > 0 {
		if slotsToRotate >= len(tw.buckets) {
			// Zero out every bucket — whole window is stale.
			slotsToRotate = len(tw.buckets)
		}
		for i := 0; i < slotsToRotate; i++ {
			tw.current = (tw.current + 1) % len(tw.buckets)
			tw.buckets[tw.current] = Bucket{timestamp: now}
		}
	}

	b := &tw.buckets[tw.current]
	b.ops++
	b.latencySum += duration.Microseconds()
	if err != nil {
		b.errors++
	}
}

// Stats returns aggregated totals for all slots still inside the window.
func (tw *TimeWindow) Stats() WindowStats {
	tw.mu.RLock()
	defer tw.mu.RUnlock()

	cutoff := time.Now().Add(-tw.window)
	var s WindowStats

	for _, b := range tw.buckets {
		if b.timestamp.After(cutoff) {
			s.TotalOps += b.ops
			s.TotalErrors += b.errors
			s.TotalLatency += b.latencySum
		}
	}

	if s.TotalOps > 0 {
		s.AvgLatency = time.Duration(s.TotalLatency/s.TotalOps) * time.Microsecond
		s.ErrorRate = float64(s.TotalErrors) / float64(s.TotalOps)
	}

	return s
}

// ---------------------------------------------------------------------------
// TenantMetrics
// ---------------------------------------------------------------------------

// TenantMetrics holds all per-tenant counters, gauges, and windows.
// All atomic fields must not be copied after first use.
type TenantMetrics struct {
	// Operation counters
	TotalOps atomic.Int64
	GetOps   atomic.Int64
	SetOps   atomic.Int64
	DelOps   atomic.Int64
	ErrorOps atomic.Int64
	HitOps   atomic.Int64 // cache hits (key found and not expired)
	MissOps  atomic.Int64 // cache misses (key absent or expired)

	// Latency histogram
	LatencyBuckets *LatencyHistogram

	// Storage gauges
	CurrentMemory atomic.Int64
	CurrentKeys   atomic.Int64
	PeakMemory    atomic.Int64
	PeakKeys      atomic.Int64

	// Network counters
	BytesIn  atomic.Int64
	BytesOut atomic.Int64

	// Sliding time-windows
	LastMinute  *TimeWindow
	LastFiveMin *TimeWindow
	LastHour    *TimeWindow
	LastDay     *TimeWindow

	// Business event counters
	QuotaViolations  atomic.Int64
	ConnectionErrors atomic.Int64
}

// newTenantMetrics allocates a TenantMetrics with all sub-objects initialised
// so no method ever dereferences a nil pointer.
func newTenantMetrics() *TenantMetrics {
	return &TenantMetrics{
		LatencyBuckets: newLatencyHistogram(),
		LastMinute:     NewTimeWindow(1*time.Minute, 5*time.Second),
		LastFiveMin:    NewTimeWindow(5*time.Minute, 15*time.Second),
		LastHour:       NewTimeWindow(1*time.Hour, 1*time.Minute),
		LastDay:        NewTimeWindow(24*time.Hour, 5*time.Minute),
	}
}

// updatePeak atomically updates a peak gauge if the current value is larger.
func updatePeak(peak *atomic.Int64, current int64) {
	for {
		old := peak.Load()
		if current <= old {
			return
		}
		if peak.CompareAndSwap(old, current) {
			return
		}
	}
}

// ---------------------------------------------------------------------------
// BusinessMetrics
// ---------------------------------------------------------------------------

// BusinessMetrics tracks revenue-impacting events across all tenants.
type BusinessMetrics struct {
	QuotaUpgrades    atomic.Int64
	QuotaDowngrades  atomic.Int64
	NewTenants       atomic.Int64
	ChurnedTenants   atomic.Int64
	APIKeyRotations  atomic.Int64
	SnapshotRestores atomic.Int64
}

// ---------------------------------------------------------------------------
// Analytics interface
// ---------------------------------------------------------------------------

// Analytics is the event-tracking backend injected into MetricsCollector.
// Implement a no-op version in tests; wire a real client (Segment, Mixpanel,
// etc.) in production.
type Analytics interface {
	Track(tenantID, event string, props map[string]interface{})
}

// noopAnalytics is the default — it silently discards every event.
type noopAnalytics struct{}

func (noopAnalytics) Track(_, _ string, _ map[string]interface{}) {}

// ---------------------------------------------------------------------------
// MetricsCollector
// ---------------------------------------------------------------------------

// MetricsCollector is the top-level object that all cache operations report to.
// It is safe to use concurrently from many goroutines.
type MetricsCollector struct {
	tenantMetrics sync.Map // key: tenantID string → value: *TenantMetrics
	business      *BusinessMetrics
	analytics     Analytics
}

// NewMetricsCollector creates a MetricsCollector ready for use.
// Pass an Analytics implementation to forward business events; pass nil to
// use a no-op implementation.
func NewMetricsCollector(a Analytics) *MetricsCollector {
	if a == nil {
		a = noopAnalytics{}
	}
	return &MetricsCollector{
		business:  &BusinessMetrics{},
		analytics: a,
	}
}

// getTenantMetrics returns the TenantMetrics for tenantID, creating and
// storing a new one atomically if this is the first call for that tenant.
func (mc *MetricsCollector) getTenantMetrics(tenantID string) *TenantMetrics {
	// Fast path: already exists.
	if v, ok := mc.tenantMetrics.Load(tenantID); ok {
		return v.(*TenantMetrics)
	}
	// Slow path: first access — create and race to store.
	fresh := newTenantMetrics()
	actual, _ := mc.tenantMetrics.LoadOrStore(tenantID, fresh)
	return actual.(*TenantMetrics)
}

// RecordOperation is the hot-path entry point called after every cache command.
// It updates all counters, the latency histogram, and all four time-windows.
func (mc *MetricsCollector) RecordOperation(tenantID string, op OperationType, duration time.Duration, err error) {
	m := mc.getTenantMetrics(tenantID)

	m.TotalOps.Add(1)

	switch op {
	case OpGet:
		m.GetOps.Add(1)
	case OpSet:
		m.SetOps.Add(1)
	case OpDel:
		m.DelOps.Add(1)
	case OpExpire:
		// Expire is not a user-visible miss/hit but still counted in TotalOps.
	case OpFlush:
		// Flush clears all keys; the caller should also reset CurrentKeys/CurrentMemory.
	}

	if err != nil {
		m.ErrorOps.Add(1)
	}

	m.LatencyBuckets.Observe(duration)

	m.LastMinute.Record(op, err, duration)
	m.LastFiveMin.Record(op, err, duration)
	m.LastHour.Record(op, err, duration)
	m.LastDay.Record(op, err, duration)
}

// IncrHit records a cache hit and increments HitOps.
func (mc *MetricsCollector) IncrHit(tenantID string) {
	mc.getTenantMetrics(tenantID).HitOps.Add(1)
}

// IncrMiss records a cache miss and increments MissOps.
func (mc *MetricsCollector) IncrMiss(tenantID string) {
	mc.getTenantMetrics(tenantID).MissOps.Add(1)
}

// AddMemory adjusts CurrentMemory by delta (positive on Set, negative on Del)
// and updates PeakMemory if a new high is reached.
func (mc *MetricsCollector) AddMemory(tenantID string, delta int64) {
	m := mc.getTenantMetrics(tenantID)
	current := m.CurrentMemory.Add(delta)
	updatePeak(&m.PeakMemory, current)
}

// IncrKeys increments CurrentKeys and updates PeakKeys if needed.
func (mc *MetricsCollector) IncrKeys(tenantID string) {
	m := mc.getTenantMetrics(tenantID)
	current := m.CurrentKeys.Add(1)
	updatePeak(&m.PeakKeys, current)
}

// DecrKeys decrements CurrentKeys (called on Del of an existing key).
func (mc *MetricsCollector) DecrKeys(tenantID string) {
	mc.getTenantMetrics(tenantID).CurrentKeys.Add(-1)
}

// GetTenantMetrics exposes a read-only snapshot for the exporter / storage layer.
func (mc *MetricsCollector) GetTenantMetrics(tenantID string) *TenantMetrics {
	return mc.getTenantMetrics(tenantID)
}

// RangeTeants iterates over every tenant's metrics.  The callback receives
// the tenantID and its *TenantMetrics; return false to stop iteration.
func (mc *MetricsCollector) RangeTenants(fn func(tenantID string, m *TenantMetrics) bool) {
	mc.tenantMetrics.Range(func(k, v interface{}) bool {
		return fn(k.(string), v.(*TenantMetrics))
	})
}

// ---------------------------------------------------------------------------
// Business-event helpers
// ---------------------------------------------------------------------------

// RecordQuotaUpgrade increments the QuotaUpgrades counter and fires a
// "quota_upgrade" analytics event.
func (mc *MetricsCollector) RecordQuotaUpgrade(tenantID, oldPlan, newPlan string) {
	mc.business.QuotaUpgrades.Add(1)
	mc.analytics.Track(tenantID, "quota_upgrade", map[string]interface{}{
		"old_plan": oldPlan,
		"new_plan": newPlan,
	})
}

// RecordQuotaDowngrade increments the QuotaDowngrades counter and fires a
// "quota_downgrade" analytics event.
func (mc *MetricsCollector) RecordQuotaDowngrade(tenantID, oldPlan, newPlan string) {
	mc.business.QuotaDowngrades.Add(1)
	mc.analytics.Track(tenantID, "quota_downgrade", map[string]interface{}{
		"old_plan": oldPlan,
		"new_plan": newPlan,
	})
}

// RecordNewTenant increments the NewTenants counter and fires a
// "tenant_created" analytics event.
func (mc *MetricsCollector) RecordNewTenant(tenantID, plan string) {
	mc.business.NewTenants.Add(1)
	mc.analytics.Track(tenantID, "tenant_created", map[string]interface{}{
		"plan": plan,
	})
}

// RecordChurnedTenant increments the ChurnedTenants counter and fires a
// "tenant_churned" analytics event.
func (mc *MetricsCollector) RecordChurnedTenant(tenantID, reason string) {
	mc.business.ChurnedTenants.Add(1)
	mc.analytics.Track(tenantID, "tenant_churned", map[string]interface{}{
		"reason": reason,
	})
}

// RecordAPIKeyRotation increments the APIKeyRotations counter and fires an
// "api_key_rotated" analytics event.
func (mc *MetricsCollector) RecordAPIKeyRotation(tenantID string) {
	mc.business.APIKeyRotations.Add(1)
	mc.analytics.Track(tenantID, "api_key_rotated", nil)
}

// RecordSnapshotRestore increments the SnapshotRestores counter and fires a
// "snapshot_restored" analytics event.
func (mc *MetricsCollector) RecordSnapshotRestore(tenantID, snapshotID string) {
	mc.business.SnapshotRestores.Add(1)
	mc.analytics.Track(tenantID, "snapshot_restored", map[string]interface{}{
		"snapshot_id": snapshotID,
	})
}
