package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"ByteJar/internal/api"
	"ByteJar/internal/auth"
	"ByteJar/internal/billing"
	"ByteJar/internal/config"
	"ByteJar/internal/database"
	"ByteJar/internal/metrics"
	"ByteJar/internal/tenant"
)

func main() {
	log.SetFlags(log.Ldate | log.Ltime | log.Lshortfile)

	// -------------------------------------------------------------------------
	// Step 1: Load configuration from environment variables.
	// -------------------------------------------------------------------------
	cfg := config.Load()
	if err := cfg.Validate(); err != nil {
		log.Fatalf("[startup] config validation failed: %v", err)
	}
	log.Printf("[startup] ByteJar API server — addr=%s", cfg.APIAddr)
	// NOTE: Never log cfg.DatabaseURL — it contains credentials.
	// NOTE: Never log cfg.JWTSecret or cfg.StripeSecretKey.

	// -------------------------------------------------------------------------
	// Step 2: Connect to PostgreSQL.
	// -------------------------------------------------------------------------
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("[startup] database connect failed: %v", err)
	}
	defer pool.Close()
	log.Printf("[startup] database connected")

	// -------------------------------------------------------------------------
	// Step 3–4: Tenant registry + manager.
	// -------------------------------------------------------------------------
	registry := tenant.NewTenantRegistry(pool)
	manager := tenant.NewTenantManager(registry)
	log.Printf("[startup] TenantManager ready — %d tenants pre-warmed", len(manager.ListTenants()))

	// -------------------------------------------------------------------------
	// Step 5–6: Metrics collector + storage flush loop.
	// -------------------------------------------------------------------------
	mc := metrics.NewMetricsCollector(nil)
	ms := metrics.NewMetricsStorage(pool, 30*time.Second)
	go ms.FlushLoop(ctx, mc)
	log.Printf("[startup] metrics flush loop started (interval=30s)")

	// -------------------------------------------------------------------------
	// Step 7: Initialise JWT manager (package-level for auth middleware).
	// -------------------------------------------------------------------------
	if err := auth.InitDefaultManager(cfg.JWTSecret); err != nil {
		log.Fatalf("[startup] JWT init failed: %v", err)
	}
	log.Printf("[startup] JWT manager initialised")

	// -------------------------------------------------------------------------
	// Step 7b: Stripe client + webhook handler (optional — skip if unconfigured).
	// -------------------------------------------------------------------------
	var sc *billing.StripeClient
	var wh *billing.WebhookHandler
	var uc *billing.UsageCalculator

	if cfg.StripeSecretKey != "" {
		sc = billing.NewStripeClient(cfg.StripeSecretKey, cfg.StripeWebhookSecret, cfg.StripePriceIDs)
		uc = billing.NewUsageCalculator(pool)

		// WebhookHandler uses a TenantManager interface — wire the in-memory manager.
		wh = billing.NewWebhookHandler(sc, pool, &tenantManagerAdapter{manager})
		log.Printf("[startup] Stripe billing enabled")
	} else {
		log.Printf("[startup] STRIPE_SECRET_KEY not set — billing routes disabled")
	}

	// -------------------------------------------------------------------------
	// Step 8: Build the HTTP server.
	// -------------------------------------------------------------------------
	apiServer := api.NewServer(cfg, pool, mc, ms, sc, uc, wh)

	srv := &http.Server{
		Addr:    cfg.APIAddr,
		Handler: apiServer.Handler(),
		// Production-safe timeouts:
		//   ReadTimeout  — time to read the entire request including body.
		//   WriteTimeout — time to write the full response after reading the request.
		//   IdleTimeout  — max time a keep-alive connection may sit idle between requests.
		// Without these, a slow/malicious client can hold a goroutine open indefinitely.
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	// -------------------------------------------------------------------------
	// Step 9: Start the server in a goroutine; block on OS signal.
	// -------------------------------------------------------------------------
	srvErr := make(chan error, 1)
	go func() {
		log.Printf("[startup] listening on %s", cfg.APIAddr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			srvErr <- err
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)

	select {
	case sig := <-quit:
		log.Printf("[shutdown] signal %s received — beginning graceful shutdown", sig)
	case err := <-srvErr:
		log.Printf("[error] server failed: %v — shutting down", err)
	}

	// -------------------------------------------------------------------------
	// Step 10: Graceful shutdown.
	//   srv.Shutdown waits for in-flight requests to complete before closing.
	//   The 30 s deadline prevents a hung request from blocking the process.
	// -------------------------------------------------------------------------
	shutCtx, shutCancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer shutCancel()

	if err := srv.Shutdown(shutCtx); err != nil {
		log.Printf("[shutdown] forced: %v", err)
	} else {
		log.Printf("[shutdown] HTTP server stopped cleanly")
	}

	// Cancel the root context to stop all background goroutines (FlushLoop, etc.)
	// and allow deferred pool.Close() to run.
	cancel()

	log.Println("[shutdown] ByteJar stopped.")
}

// ---------------------------------------------------------------------------
// tenantManagerAdapter adapts *tenant.TenantManager to the
// billing.TenantManager interface (ChangePlan + SuspendTenant).
// TenantManager does not yet have a ChangePlan method — stub it here so the
// code compiles; implement it as part of step-12.
// ---------------------------------------------------------------------------

type tenantManagerAdapter struct {
	m *tenant.TenantManager
}

func (a *tenantManagerAdapter) ChangePlan(tenantID, planID string) error {
	// TODO(step-12): implement quota update + DB persistence
	log.Printf("[billing] ChangePlan tenant=%s plan=%s (not yet implemented)", tenantID, planID)
	return nil
}

func (a *tenantManagerAdapter) SuspendTenant(id, reason string) error {
	return a.m.SuspendTenant(id, reason)
}
