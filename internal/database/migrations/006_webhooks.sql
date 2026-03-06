-- 006_webhooks.sql
CREATE TABLE IF NOT EXISTS processed_webhook_events (
    stripe_event_id VARCHAR(128) PRIMARY KEY,
    processed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
