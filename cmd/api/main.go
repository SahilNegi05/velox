package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"

	"ByteJar/internal/config"
	"ByteJar/internal/database"
	"ByteJar/internal/tenant"
)

func main() {
	log.SetFlags(log.Ldate | log.Ltime | log.Lshortfile)
	log.Println("ByteJar API starting...")

	// -------------------------------------------------------------------------
	// 1. Load configuration from environment variables.
	// -------------------------------------------------------------------------
	cfg := config.Load()
	log.Printf("Server addr   : %s", cfg.ServerAddr)
	log.Printf("Snapshot dir  : %s", cfg.SnapshotDir)

	// -------------------------------------------------------------------------
	// 2. Connect to PostgreSQL using pgx/v5 connection pool.
	// -------------------------------------------------------------------------
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("failed to connect to database: %v", err)
	}
	defer pool.Close()
	log.Println("Database connected ✓")

	// -------------------------------------------------------------------------
	// 3. Wire up TenantRegistry → TenantManager (Phase 2, README step 4→5→6).
	//    registry wraps the DB pool; manager owns the in-memory tenant cache
	//    and delegates all persistence back to the registry.
	// -------------------------------------------------------------------------
	registry := tenant.NewTenantRegistry(pool)

	manager := tenant.NewTenantManager(registry)
	log.Printf("TenantManager ready — %d tenants pre-warmed", len(manager.ListTenants()))

	// -------------------------------------------------------------------------
	// 4. TODO(step-5): Start the TCP cache server here, passing manager so
	//    each connection can authenticate and route to the right tenant.
	// -------------------------------------------------------------------------
	log.Printf("Listening on %s (cache server stub — implement in Step 5)", cfg.ServerAddr)

	// -------------------------------------------------------------------------
	// 5. Block until SIGINT / SIGTERM, then shut down cleanly.
	// -------------------------------------------------------------------------
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	sig := <-quit
	log.Printf("Received signal %s — shutting down gracefully...", sig)
	cancel()
	log.Println("ByteJar API stopped.")
}
