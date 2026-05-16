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
	"ByteJar/internal/config"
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
	cfg *config.Config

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
// Optional (pass nil to disable the related route group):
//
//	sc         — Stripe client; nil disables /billing/plans, /checkout, /usage.
//	uc         — usage calculator; nil disables /billing/usage.
//	wh         — webhook handler; nil disables POST /billing/webhook.
func NewServer(
	cfg *config.Config,
	pool *pgxpool.Pool,
	mc *metrics.MetricsCollector,
	ms *metrics.MetricsStorage,
	sc *billing.StripeClient,
	uc *billing.UsageCalculator,
	wh *billing.WebhookHandler,
) *Server {
	if cfg == nil {
		cfg = &config.Config{}
	}
	s := &Server{
		mux:     http.NewServeMux(),
		cfg:     cfg,
		auth:    handlers.NewAuthHandler(pool, cfg.JWTSecret, cfg.CookieSecure),
		tenants: handlers.NewTenantHandler(pool),
		met:     handlers.NewMetricsHandler(mc, ms, pool),
		browser: handlers.NewCacheBrowserHandler(pool, cfg.CacheAddr),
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
//	RequestID → Logger → Recovery → CORS → SecurityHeaders → MaxBody → RateLimit → mux
func (s *Server) Handler() http.Handler {
	var origins []string
	if s.cfg != nil {
		origins = s.cfg.AllowedOrigins
	}
	return middleware.Chain(
		s.mux,
		middleware.RequestID,
		middleware.Logger,
		middleware.Recovery,
		middleware.CORS(origins),
		middleware.SecurityHeaders,
		middleware.MaxBody,
		middleware.RateLimit,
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
	// Auth — strict per-IP rate limiting (no double global bucket on these routes)
	// -----------------------------------------------------------------------
	authLimited := func(h http.HandlerFunc) http.Handler {
		return middleware.AuthRateLimit(h)
	}

	s.mux.Handle("POST /api/v1/auth/signup", authLimited(s.auth.Signup))
	s.mux.Handle("POST /api/v1/auth/login", authLimited(s.auth.Login))
	s.mux.Handle("POST /api/v1/auth/refresh", authLimited(s.auth.RefreshToken))
	s.mux.Handle("POST /api/v1/auth/logout", authLimited(s.auth.Logout))
	s.mux.HandleFunc("GET /api/v1/auth/verify-email", s.auth.VerifyEmail)

	// -----------------------------------------------------------------------
	// Protected helper — wraps any HandlerFunc with JWT auth middleware
	// -----------------------------------------------------------------------
	protected := func(h http.HandlerFunc) http.Handler {
		return middleware.Auth(h)
	}

	s.mux.Handle("GET /api/v1/auth/me", protected(s.auth.Me))
	s.mux.Handle("POST /api/v1/auth/resend-verification", protected(s.auth.ResendVerification))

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
	// Cache Browser — JWT auth required; X-Cache-Api-Key header for RESP AUTH
	// -----------------------------------------------------------------------
	s.mux.Handle("GET /api/v1/tenants/{id}/cache/keys", protected(s.browser.ListKeys))
	s.mux.Handle("GET /api/v1/tenants/{id}/cache/keys/{key}", protected(s.browser.GetKey))

	// -----------------------------------------------------------------------
	// User data (GDPR-style helpers)
	// -----------------------------------------------------------------------
	s.mux.Handle("GET /api/v1/users/me/export", protected(s.auth.ExportUserData))
	s.mux.Handle("DELETE /api/v1/users/me", protected(s.auth.DeleteAccount))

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
	// Prometheus scrape — optional bearer token (see PROMETHEUS_METRICS_BEARER_TOKEN)
	// -----------------------------------------------------------------------
	if s.promExporter != nil {
		h := http.Handler(s.promExporter)
		if s.cfg != nil && s.cfg.PrometheusMetricsBearerToken != "" {
			h = middleware.BearerTokenGate(s.cfg.PrometheusMetricsBearerToken)(s.promExporter)
		}
		s.mux.Handle("GET /metrics", h)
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
