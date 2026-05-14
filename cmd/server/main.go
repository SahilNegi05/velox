// main.go is the entry point for the ByteJar cache server.
//
// Boot sequence:
//  1. Load configuration and open a database connection pool.
//  2. Create the TenantRegistry and TenantManager. This pre-warms active
//     tenants from PostgreSQL into memory and initializes their isolated stores.
//  3. Open a TCP listener on the configured server address (default :6380).
//  4. Accept client connections in a loop, handing each off to a goroutine
//     with protocol.NewConnection(conn, tm, pool).Handle().
//  5. Listen for SIGTERM/SIGINT to trigger a graceful shutdown, closing
//     the listener and allowing in-flight requests to drain.
package main

import (
	"context"
	"errors"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"

	"ByteJar/internal/config"
	"ByteJar/internal/database"
	"ByteJar/internal/protocol"
	"ByteJar/internal/tenant"
)

func main() {
	log.SetFlags(log.Ldate | log.Ltime | log.Lshortfile)
	cfg := config.Load()

	// -----------------------------------------------------------------------
	// Step 1: Open a *pgxpool.Pool connection.
	// -----------------------------------------------------------------------
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("[server] db connect: %v", err)
	}
	defer pool.Close()
	log.Printf("[server] database connected")

	// -----------------------------------------------------------------------
	// Step 2 & 3: Create Registry and Manager.
	// NewTenantManager automatically calls registry.LoadAll() and populates
	// the in-memory map, so step-4-wiring-4 (pre-warming) is implicitly handled.
	// -----------------------------------------------------------------------
	registry := tenant.NewTenantRegistry(pool)
	tm := tenant.NewTenantManager(registry)

	// Ensure the root snapshot directory exists if we're using it
	if cfg.SnapshotDir != "" {
		if err := os.MkdirAll(cfg.SnapshotDir, 0755); err != nil {
			log.Fatalf("[server] could not create snapshot dir %s: %v", cfg.SnapshotDir, err)
		}
		// The manager isn't natively starting background loops for every dynamically
		// created tenant in this simplified exercise, but in a full deployment,
		// TenantManager.CreateTenant and loadTenant would kick off those goroutines.
	}

	log.Printf("[server] TenantManager ready — %d tenants pre-warmed", len(tm.ListTenants()))

	// -----------------------------------------------------------------------
	// Step 5: Open TCP listener
	// -----------------------------------------------------------------------
	listenAddr := cfg.ServerAddr
	var lc net.ListenConfig
	listener, err := lc.Listen(ctx, "tcp", listenAddr)
	if err != nil {
		log.Fatalf("[server] failed to listen on %s: %v", listenAddr, err)
	}
	log.Printf("[server] ByteJar Redis-protocol server listening on %s", listenAddr)

	// We use a channel to communicate listener errors back to the main goroutine
	acceptErr := make(chan error, 1)

	// -----------------------------------------------------------------------
	// Step 6: Accept connections in a background goroutine
	// -----------------------------------------------------------------------
	go func() {
		for {
			conn, err := listener.Accept()
			if err != nil {
				// If the context is canceled (via signal), Accept() returns an error
				select {
				case <-ctx.Done():
					acceptErr <- nil // graceful shutdown triggered
					return
				default:
				}
				if errors.Is(err, net.ErrClosed) {
					acceptErr <- nil
					return
				}
				log.Printf("[server] accept error: %v", err)
				continue
			}

			// Pass `tm` so the parser can select the proper tenant store after AUTH
			go protocol.NewConnection(conn, tm, pool).Handle()
		}
	}()

	// -----------------------------------------------------------------------
	// Wait for Graceful Shutdown (Step-4-wiring-6)
	// -----------------------------------------------------------------------
	select {
	case <-ctx.Done():
		log.Println("[server] shutdown signal received, closing TCP listener...")
	case err := <-acceptErr:
		if err != nil {
			log.Printf("[server] listener failed: %v", err)
		}
	}

	// Stop accepting new connections
	if err := listener.Close(); err != nil {
		log.Printf("[server] error closing listener: %v", err)
	}

	// Allow actively running requests to finish or connections to drain if we had
	// a connection tracker here. For now, we just let the process exit cleanly.
	log.Println("[server] shutdown complete.")
}
