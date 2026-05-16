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
	"crypto/tls"
	"errors"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"
	"time"

	"ByteJar/internal/config"
	"ByteJar/internal/database"
	"ByteJar/internal/metrics"
	"ByteJar/internal/protocol"
	"ByteJar/internal/tenant"
)

// metricsAdapter bridges store.MetricsRecorder (RecordOperation op int)
// to metrics.MetricsCollector (RecordOperation op OperationType).
// The int constants in store/store.go mirror metrics.Op* in the same order.
type metricsAdapter struct{ mc *metrics.MetricsCollector }

func (a *metricsAdapter) RecordOperation(tenantID string, op int, d time.Duration, err error) {
	a.mc.RecordOperation(tenantID, metrics.OperationType(op), d, err)
}
func (a *metricsAdapter) IncrHit(tenantID string)            { a.mc.IncrHit(tenantID) }
func (a *metricsAdapter) IncrMiss(tenantID string)           { a.mc.IncrMiss(tenantID) }
func (a *metricsAdapter) AddMemory(tenantID string, d int64) { a.mc.AddMemory(tenantID, d) }
func (a *metricsAdapter) IncrKeys(tenantID string)           { a.mc.IncrKeys(tenantID) }
func (a *metricsAdapter) DecrKeys(tenantID string)           { a.mc.DecrKeys(tenantID) }

func main() {
	log.SetFlags(log.Ldate | log.Ltime | log.Lshortfile)
	cfg := config.Load()
	if err := cfg.Validate(); err != nil {
		log.Fatalf("[startup] config validation failed: %v", err)
	}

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

	// Wire the MetricsCollector so every tenant store records ops, latency,
	// memory, and key counts that the dashboard can query via the API.
	mc := metrics.NewMetricsCollector(nil)
	tm.SetMetrics(&metricsAdapter{mc})

	tm.SetSnapshotDir(cfg.SnapshotDir)
	if cfg.SnapshotEncryptionKeyHex != "" {
		k, err := config.ParseSnapshotEncryptionKey(cfg.SnapshotEncryptionKeyHex)
		if err != nil {
			log.Fatalf("[server] snapshot encryption key: %v", err)
		}
		tm.SetSnapshotEncryptionKey(k)
	}

	// Ensure snapshot dir exists before Warmup so stores can restore state.
	if cfg.SnapshotDir != "" {
		if err := os.MkdirAll(cfg.SnapshotDir, 0755); err != nil {
			log.Fatalf("[server] could not create snapshot dir %s: %v", cfg.SnapshotDir, err)
		}
	}

	// Pre-warm tenants AFTER SetMetrics so every store is instrumented.
	tm.Warmup()

	// Flush in-memory metrics to PostgreSQL every 30s so the API container
	// can serve live stats without inter-process shared memory.
	ms := metrics.NewMetricsStorage(pool, 30*time.Second)
	go ms.FlushLoop(ctx, mc)

	// -----------------------------------------------------------------------
	// Step 5: Open TCP / TLS listener
	// -----------------------------------------------------------------------
	listenAddr := cfg.ServerAddr
	var listener net.Listener
	var listenErr error
	if cfg.TLSCertPath != "" && cfg.TLSKeyPath != "" {
		cert, tlsErr := tls.LoadX509KeyPair(cfg.TLSCertPath, cfg.TLSKeyPath)
		if tlsErr != nil {
			log.Fatalf("[server] TLS cert: %v", tlsErr)
		}
		tlsCfg := &tls.Config{
			Certificates: []tls.Certificate{cert},
			MinVersion:   tls.VersionTLS12,
		}
		listener, listenErr = tls.Listen("tcp", listenAddr, tlsCfg)
		if listenErr != nil {
			log.Fatalf("[server] failed to listen with TLS on %s: %v", listenAddr, listenErr)
		}
		log.Printf("[server] ByteJar RESP server listening with TLS on %s", listenAddr)
	} else {
		var lc net.ListenConfig
		listener, listenErr = lc.Listen(ctx, "tcp", listenAddr)
		if listenErr != nil {
			log.Fatalf("[server] failed to listen on %s: %v", listenAddr, listenErr)
		}
		log.Printf("[server] ByteJar RESP server listening on %s (plaintext — set TLS_CERT_PATH and TLS_KEY_PATH for production)", listenAddr)
	}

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
