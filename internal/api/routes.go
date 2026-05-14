package api

// Package api — routes.go
//
// Purpose:
//   Wires all HTTP routes to their handlers and applies the middleware chain.
//   The Server struct owns all dependencies so handlers never use global state.

import (
	"ByteJar/internal/api/handlers"
	"ByteJar/internal/api/middleware"
	"ByteJar/internal/billing"
	"ByteJar/internal/metrics"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
)

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

// Server owns all top-level dependencies and exposes the routed http.Handler.
// Construct it once at startup via NewServer; never share it after calling Handler().
type Server struct {
	mux *http.ServeMux

	// Handler groups — each is responsible for one resource domain.
	auth    *handlers.AuthHandler
	tenants *handlers.TenantHandler
	met     *handlers.MetricsHandler
	bill    *handlers.BillingHandler
	browser *handlers.CacheBrowserHandler

	// Webhook is wired directly because it lives in the billing package and
	// must NOT be behind the JWT auth middleware.
	webhook *billing.WebhookHandler

	// Prometheus exporter is an http.Handler; kept separate from BillingHandler.
	promExporter http.Handler
}

// NewServer constructs a Server, wires all handler structs, registers routes,
// and returns the server ready to serve.
//
// Required:
//
//	pool       — pgxpool for all DB operations.
//	jwtSecret  — HMAC secret for signing/verifying JWT access tokens.
//	mc         — in-process metrics collector (real-time counters).
//	ms         — metrics storage used for historical aggregation queries.
//
// Optional (pass nil to disable the related route group):
//
//	sc         — Stripe client; nil disables /billing/plans, /checkout, /usage.
//	uc         — usage calculator; nil disables /billing/usage.
//	wh         — webhook handler; nil disables POST /billing/webhook.
func NewServer(
	pool *pgxpool.Pool,
	jwtSecret string,
	mc *metrics.MetricsCollector,
	ms *metrics.MetricsStorage,
	sc *billing.StripeClient,
	uc *billing.UsageCalculator,
	wh *billing.WebhookHandler,
	cacheAddr string,
) *Server {
	s := &Server{
		mux:     http.NewServeMux(),
		auth:    handlers.NewAuthHandler(pool, jwtSecret),
		tenants: handlers.NewTenantHandler(pool),
		met:     handlers.NewMetricsHandler(mc, ms, pool),
		browser: handlers.NewCacheBrowserHandler(pool, cacheAddr),
		webhook: wh,
	}

	if sc != nil && uc != nil {
		s.bill = handlers.NewBillingHandler(pool, sc, uc)
	}

	if mc != nil {
		s.promExporter = metrics.NewPrometheusExporter(mc)
	}

	s.registerRoutes()
	return s
}

// Handler returns the fully-composed http.Handler with the middleware chain applied.
//
// Middleware order (outermost → innermost):
//
//	RequestID → Logger → Recovery → RateLimit → mux
func (s *Server) Handler() http.Handler {
	return middleware.Chain(
		s.mux,
		middleware.RequestID, // every request gets a unique ID first
		middleware.Logger,    // log after RequestID so the ID is in every log line
		middleware.Recovery,  // catch panics before they reach the network
		middleware.RateLimit, // throttle before auth to prevent DoS / brute-force
	)
}

// registerRoutes groups routes by resource concern and attaches the correct
// per-group middleware. All routes use Go 1.22+ method-prefixed patterns
// ("METHOD /path") for free method dispatch without a third-party router.
func (s *Server) registerRoutes() {
	// -----------------------------------------------------------------------
	// Health — no auth, no rate limit (liveness/readiness probes must be fast)
	// -----------------------------------------------------------------------
	s.mux.HandleFunc("GET /healthz", healthCheck)
	s.mux.HandleFunc("GET /readyz", readinessCheck)

	// -----------------------------------------------------------------------
	// Auth — not behind JWT middleware, but still rate-limited
	// -----------------------------------------------------------------------
	authLimited := func(h http.HandlerFunc) http.Handler {
		return middleware.RateLimit(h)
	}

	s.mux.Handle("POST /api/v1/auth/signup", authLimited(s.auth.Signup))
	s.mux.Handle("POST /api/v1/auth/login", authLimited(s.auth.Login))
	s.mux.Handle("POST /api/v1/auth/refresh", authLimited(s.auth.RefreshToken))
	s.mux.Handle("POST /api/v1/auth/logout", authLimited(s.auth.Logout))

	// -----------------------------------------------------------------------
	// Protected helper — wraps any HandlerFunc with JWT auth middleware
	// -----------------------------------------------------------------------
	protected := func(h http.HandlerFunc) http.Handler {
		return middleware.Auth(h)
	}

	// -----------------------------------------------------------------------
	// Tenants — JWT auth required
	// -----------------------------------------------------------------------
	s.mux.Handle("POST /api/v1/tenants", protected(s.tenants.CreateTenant))
	s.mux.Handle("GET /api/v1/tenants", protected(s.tenants.ListTenants))
	s.mux.Handle("GET /api/v1/tenants/{id}", protected(s.tenants.GetTenant))
	s.mux.Handle("PATCH /api/v1/tenants/{id}", protected(s.tenants.UpdateTenant))
	s.mux.Handle("DELETE /api/v1/tenants/{id}", protected(s.tenants.DeleteTenant))

	// -----------------------------------------------------------------------
	// API Keys — JWT auth required
	// -----------------------------------------------------------------------
	s.mux.Handle("POST /api/v1/tenants/{id}/api-keys", protected(s.tenants.CreateAPIKey))
	s.mux.Handle("GET /api/v1/tenants/{id}/api-keys", protected(s.tenants.ListAPIKeys))
	s.mux.Handle("DELETE /api/v1/tenants/{id}/api-keys/{keyID}", protected(s.tenants.RevokeAPIKey))

	// -----------------------------------------------------------------------
	// Tenant Metrics — JWT auth required
	// -----------------------------------------------------------------------
	s.mux.Handle("GET /api/v1/tenants/{id}/metrics", protected(s.met.GetMetrics))
	s.mux.Handle("GET /api/v1/tenants/{id}/metrics/history", protected(s.met.GetMetricsHistory))

	// -----------------------------------------------------------------------
	// Cache Browser — JWT auth required; apikey param used for RESP auth
	// -----------------------------------------------------------------------
	s.mux.Handle("GET /api/v1/tenants/{id}/cache/keys", protected(s.browser.ListKeys))
	s.mux.Handle("GET /api/v1/tenants/{id}/cache/keys/{key}", protected(s.browser.GetKey))

	// -----------------------------------------------------------------------
	// Billing — JWT auth required (except webhook)
	// -----------------------------------------------------------------------
	if s.bill != nil {
		s.mux.Handle("GET /api/v1/billing/plans", protected(s.bill.ListPlans))
		s.mux.Handle("POST /api/v1/billing/checkout", protected(s.bill.CreateCheckout))
		s.mux.Handle("GET /api/v1/billing/usage", protected(s.bill.GetUsageReport))
	}

	// IMPORTANT: webhook must NOT be behind JWT auth.
	// Stripe authenticates via Stripe-Signature header — no Bearer token.
	if s.webhook != nil {
		s.mux.HandleFunc("POST /api/v1/billing/webhook", s.webhook.HandleWebhook)
	}

	// -----------------------------------------------------------------------
	// Prometheus scrape — no auth; protect via network policy / IP allowlist
	// -----------------------------------------------------------------------
	if s.promExporter != nil {
		s.mux.Handle("GET /metrics", s.promExporter)
	}
}

// ---------------------------------------------------------------------------
// Health handlers
// ---------------------------------------------------------------------------

// healthCheck responds 200 OK to indicate the process is alive.
// Used by load-balancers / container orchestrators as a liveness probe.
func healthCheck(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"status":"ok"}`))
}

// readinessCheck responds 200 OK when the server is ready to accept traffic.
// TODO(step-9-r5): check DB pool + downstream dependencies here and return
// 503 if any are unavailable, so the load-balancer stops routing during cold
// starts or dependency outages.
func readinessCheck(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"status":"ready"}`))
}
