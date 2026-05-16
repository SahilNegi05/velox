package config

import (
	"encoding/hex"
	"fmt"
	"os"
	"strings"
)

// Config holds all runtime configuration loaded from environment variables.
type Config struct {
	// DatabaseURL is the full PostgreSQL DSN.
	DatabaseURL string

	// ServerAddr is the TCP address the cache (Redis-protocol) server listens on.
	ServerAddr string

	// APIAddr is the TCP address the HTTP API server listens on.
	APIAddr string

	// CacheAddr is the host:port of the cache server the API dials for
	// internal operations like the cache key browser.
	CacheAddr string

	// SnapshotDir is the directory where per-tenant snapshots are stored.
	SnapshotDir string

	// JWTSecret is the HMAC secret used to sign and verify JWT access tokens.
	JWTSecret string

	// StripeSecretKey is the Stripe API secret (sk_live_... or sk_test_...).
	StripeSecretKey string

	// StripeWebhookSecret is the signing secret for verifying Stripe webhook events
	StripeWebhookSecret string

	// StripePriceIDs maps internal plan IDs to Stripe Price IDs.
	StripePriceIDs map[string]string

	// AllowedOrigins lists dashboard/API browser origins for CORS (from ALLOWED_ORIGINS CSV).
	AllowedOrigins []string

	// TLSCertPath and TLSKeyPath enable TLS on the RESP cache server when both are set.
	TLSCertPath string
	TLSKeyPath  string

	// SnapshotEncryptionKeyHex is 64 hex chars (32 bytes) used to encrypt tenant snapshots at rest.
	SnapshotEncryptionKeyHex string

	// CookieSecure sets Secure flag on auth cookies (disable for local HTTP dev).
	CookieSecure bool

	// PrometheusMetricsBearerToken, when non-empty, protects GET /metrics.
	PrometheusMetricsBearerToken string
}

// Load reads configuration from environment variables and returns a Config.
func Load() *Config {
	cfg := &Config{
		DatabaseURL:         getenv("DATABASE_URL", ""),
		ServerAddr:          getenv("SERVER_ADDR", ":6380"),
		CacheAddr:           getenv("CACHE_ADDR", "localhost:6380"),
		APIAddr:             getenv("API_ADDR", ":8080"),
		SnapshotDir:         getenv("SNAPSHOT_DIR", "./data"),
		JWTSecret:           getenv("JWT_SECRET", ""),
		StripeSecretKey:     getenv("STRIPE_SECRET_KEY", ""),
		StripeWebhookSecret: getenv("STRIPE_WEBHOOK_SECRET", ""),
		StripePriceIDs: map[string]string{
			"pro":        getenv("STRIPE_PRICE_PRO", ""),
			"enterprise": getenv("STRIPE_PRICE_ENTERPRISE", ""),
		},
		AllowedOrigins:               splitCSV(getenv("ALLOWED_ORIGINS", "")),
		TLSCertPath:                  getenv("TLS_CERT_PATH", ""),
		TLSKeyPath:                   getenv("TLS_KEY_PATH", ""),
		SnapshotEncryptionKeyHex:     getenv("SNAPSHOT_ENCRYPTION_KEY", ""),
		CookieSecure:                 getenv("COOKIE_SECURE", "true") != "false",
		PrometheusMetricsBearerToken: getenv("PROMETHEUS_METRICS_BEARER_TOKEN", ""),
	}
	return cfg
}

// Validate ensures that all critical configuration values are present.
func (c *Config) Validate() error {
	if c.DatabaseURL == "" {
		return fmt.Errorf("DATABASE_URL is required")
	}
	if c.JWTSecret == "" {
		return fmt.Errorf("JWT_SECRET is required")
	}
	if len(c.JWTSecret) < 64 {
		return fmt.Errorf("JWT_SECRET must be at least 64 characters")
	}
	if c.TLSCertPath != "" && c.TLSKeyPath == "" {
		return fmt.Errorf("TLS_KEY_PATH is required when TLS_CERT_PATH is set")
	}
	if c.TLSKeyPath != "" && c.TLSCertPath == "" {
		return fmt.Errorf("TLS_CERT_PATH is required when TLS_KEY_PATH is set")
	}
	if c.SnapshotEncryptionKeyHex != "" {
		if _, err := ParseSnapshotEncryptionKey(c.SnapshotEncryptionKeyHex); err != nil {
			return err
		}
	}
	return nil
}

// ParseSnapshotEncryptionKey decodes a 64-character hex string into 32 bytes.
func ParseSnapshotEncryptionKey(hexKey string) ([]byte, error) {
	hexKey = strings.TrimSpace(hexKey)
	if len(hexKey) != 64 {
		return nil, fmt.Errorf("SNAPSHOT_ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)")
	}
	b, err := hex.DecodeString(hexKey)
	if err != nil {
		return nil, fmt.Errorf("SNAPSHOT_ENCRYPTION_KEY: invalid hex: %w", err)
	}
	return b, nil
}

func splitCSV(s string) []string {
	if strings.TrimSpace(s) == "" {
		return nil
	}
	parts := strings.Split(s, ",")
	var out []string
	for _, p := range parts {
		if t := strings.TrimSpace(p); t != "" {
			out = append(out, t)
		}
	}
	return out
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
