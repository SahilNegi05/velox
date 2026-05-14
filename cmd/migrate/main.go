// cmd/migrate/main.go applies all SQL migrations in internal/database/migrations/
// in lexicographic order (001 before 002 before 003, etc.).
//
// Usage:
//
//	go run ./cmd/migrate/main.go
//	# or after: go build -o bin/migrate ./cmd/migrate && ./bin/migrate
//
// DATABASE_URL is read from the environment (see `internal/config/config.go`;
// the default matches `deployments/docker-compose.yml` for local Postgres).
//
//	export DATABASE_URL="postgresql://user:pass@host/db?sslmode=require"
package main

import (
	"context"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"ByteJar/internal/config"
	"ByteJar/internal/database"
)

// migrationsDir returns the path to SQL migrations.
// Defaults to /internal/database/migrations (path inside Docker container).
// Override with MIGRATIONS_DIR env var for local development.
func migrationsDir() string {
	if v := os.Getenv("MIGRATIONS_DIR"); v != "" {
		return v
	}
	// inside Docker the files are copied to /internal/database/migrations
	// locally they live at internal/database/migrations (relative to repo root)
	if _, err := os.Stat("/internal/database/migrations"); err == nil {
		return "/internal/database/migrations"
	}
	return "internal/database/migrations"
}

func main() {
	log.SetFlags(log.Ldate | log.Ltime | log.Lshortfile)
	log.Println("ByteJar migrate — starting")

	cfg := config.Load()
	ctx := context.Background()

	// Connect to PostgreSQL using pgx/v5 pool.
	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("failed to connect to database: %v", err)
	}
	defer pool.Close()
	log.Printf("Connected to database ✓")

	// Collect and sort all .sql files.
	dir := migrationsDir()
	entries, err := os.ReadDir(dir)
	if err != nil {
		log.Fatalf("cannot read migrations directory %q: %v", dir, err)
	}

	var files []string
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ".sql") {
			files = append(files, e.Name())
		}
	}
	sort.Strings(files) // guarantees 001 → 002 → 003 order

	if len(files) == 0 {
		log.Println("No migration files found — nothing to do.")
		return
	}

	applied := 0
	for _, file := range files {
		path := filepath.Join(dir, file)

		content, err := os.ReadFile(path)
		if err != nil {
			log.Fatalf("cannot read %s: %v", path, err)
		}

		sql := strings.TrimSpace(string(content))
		if sql == "" {
			log.Printf("  SKIP  %s (empty file)", file)
			continue
		}

		log.Printf("  RUN   %s", file)
		if _, err := pool.Exec(ctx, sql); err != nil {
			log.Fatalf("  FAIL  %s: %v", file, err)
		}
		log.Printf("  OK    %s", file)
		applied++
	}

	log.Printf("Done — %d/%d migrations applied successfully.", applied, len(files))
}
