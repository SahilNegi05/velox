package config

import "os"

// Config holds all runtime configuration loaded from environment variables.
type Config struct {
	// DatabaseURL is the full PostgreSQL DSN.
	// Example: postgres://user:pass@localhost:5432/bytejar?sslmode=disable
	DatabaseURL string

	// ServerAddr is the TCP address the cache server listens on.
	ServerAddr string

	// SnapshotDir is the directory where per-tenant snapshots are stored.
	SnapshotDir string
}

// Load reads configuration from environment variables and returns a Config.
// Missing required variables cause the caller to fail at connection time, not here.
func Load() *Config {
	return &Config{
		DatabaseURL: getenv("DATABASE_URL", "postgresql://neondb_owner:npg_W7guV1IeYDsT@ep-solitary-surf-a1pilte1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"),
		ServerAddr:  getenv("SERVER_ADDR", ":6380"),
		SnapshotDir: getenv("SNAPSHOT_DIR", "./data"),
	}
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
