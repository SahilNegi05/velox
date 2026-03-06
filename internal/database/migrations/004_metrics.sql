CREATE TABLE IF NOT EXISTS metrics_snapshots (
    id             BIGSERIAL PRIMARY KEY,
    tenant_id      VARCHAR(64) NOT NULL REFERENCES tenants(id),
    captured_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Operation counters (cumulative since tenant creation)
    total_ops      BIGINT NOT NULL DEFAULT 0,
    get_ops        BIGINT NOT NULL DEFAULT 0,
    set_ops        BIGINT NOT NULL DEFAULT 0,
    del_ops        BIGINT NOT NULL DEFAULT 0,
    error_ops      BIGINT NOT NULL DEFAULT 0,

    -- Point-in-time gauges
    current_memory BIGINT NOT NULL DEFAULT 0,
    current_keys   BIGINT NOT NULL DEFAULT 0,
    connections    INT    NOT NULL DEFAULT 0,

    -- Latency percentiles (microseconds)
    p50_latency    INT NOT NULL DEFAULT 0,
    p95_latency    INT NOT NULL DEFAULT 0,
    p99_latency    INT NOT NULL DEFAULT 0,

    -- Network
    bytes_in       BIGINT NOT NULL DEFAULT 0,
    bytes_out      BIGINT NOT NULL DEFAULT 0
);

-- Queries almost always filter by tenant + time range
CREATE INDEX IF NOT EXISTS idx_metrics_tenant_time
    ON metrics_snapshots(tenant_id, captured_at DESC);
