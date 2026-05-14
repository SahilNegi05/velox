package config

import "os"

// Config holds all runtime configuration loaded from environment variables.
type Config struct {
	// DatabaseURL is the full PostgreSQL DSN.
	// Example: postgres://user:pass@localhost:5432/bytejar?sslmode=disable
	// NEVER log this value — it contains credentials.
	DatabaseURL string

	// ServerAddr is the TCP address the cache (Redis-protocol) server listens on.
	ServerAddr string

	// APIAddr is the TCP address the HTTP API server listens on.
	// Separate from ServerAddr so both can run in the same process.
	APIAddr string

	// SnapshotDir is the directory where per-tenant snapshots are stored.
	SnapshotDir string

	// JWTSecret is the HMAC secret used to sign and verify JWT access tokens.
	// Must be at least 32 bytes. Rotate without downtime by adding a secondary
	// key and draining old tokens within the access TTL window.
	JWTSecret string

	// StripeSecretKey is the Stripe API secret (sk_live_... or sk_test_...).
	// Never expose this in logs or error responses.
	StripeSecretKey string

	// StripeWebhookSecret is the signing secret for verifying Stripe webhook events
	// (whsec_...). Obtained from the Stripe dashboard Webhooks section.
	StripeWebhookSecret string

	// CacheAddr is the host:port of the cache server the API dials for
	// internal operations like the cache key browser.
	CacheAddr string

	// StripePriceIDs maps internal plan IDs to Stripe Price IDs.
	StripePriceIDs map[string]string
}

// Load reads configuration from environment variables and returns a Config.
// Missing required variables are not fatal here — they will fail at the point
// of first use (DB connect, JWT init, etc.) so the error message is contextual.
func Load() *Config {
	return &Config{
		// Default matches deployments/docker-compose.yml (Postgres on localhost:5432).
		DatabaseURL:         getenv("DATABASE_URL", "postgresql://neondb_owner:npg_W7guV1IeYDsT@ep-solitary-surf-a1pilte1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"),
		ServerAddr:          getenv("SERVER_ADDR", ":6380"),
		CacheAddr:           getenv("CACHE_ADDR", "localhost:6380"),
		APIAddr:             getenv("API_ADDR", ":8080"),
		SnapshotDir:         getenv("SNAPSHOT_DIR", "./data"),
		JWTSecret:           getenv("JWT_SECRET", "change-me-in-production-min-32-bytes!!"),
		StripeSecretKey:     getenv("STRIPE_SECRET_KEY", ""),
		StripeWebhookSecret: getenv("STRIPE_WEBHOOK_SECRET", ""),
		StripePriceIDs: map[string]string{
			"pro":        getenv("STRIPE_PRICE_PRO", ""),
			"enterprise": getenv("STRIPE_PRICE_ENTERPRISE", ""),
		},
	}
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
