package handlers

// Package handlers — billing.go
//
// Purpose:
//   HTTP handlers for plan listing, Stripe Checkout, usage reports,
//   and the Stripe webhook receiver.

import (
	"ByteJar/internal/api/middleware"
	"ByteJar/internal/billing"
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// ---------------------------------------------------------------------------
// BillingHandler
// ---------------------------------------------------------------------------

// BillingHandler wraps the DB pool, Stripe client, and usage calculator.
type BillingHandler struct {
	pool   *pgxpool.Pool
	stripe *billing.StripeClient
	usage  *billing.UsageCalculator
}

// NewBillingHandler constructs a BillingHandler.
func NewBillingHandler(pool *pgxpool.Pool, sc *billing.StripeClient, uc *billing.UsageCalculator) *BillingHandler {
	return &BillingHandler{
		pool:   pool,
		stripe: sc,
		usage:  uc,
	}
}

// ---------------------------------------------------------------------------
// ListPlans — GET /api/v1/billing/plans
// ---------------------------------------------------------------------------

// ListPlans returns all public plans. The response is cache-friendly.
func (h *BillingHandler) ListPlans(w http.ResponseWriter, r *http.Request) {
	rows, err := h.pool.Query(r.Context(), `
		SELECT id, name, description, price_cents,
		       max_memory, max_keys, max_connections, max_ops_per_sec
		FROM plans
		WHERE is_public = true
		ORDER BY sort_order ASC
	`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list plans")
		log.Printf("ERROR: ListPlans query: %v", err)
		return
	}
	defer rows.Close()

	type planRow struct {
		ID             string `json:"id"`
		Name           string `json:"name"`
		Description    string `json:"description"`
		PriceCents     int64  `json:"price_cents"`
		MaxMemory      int64  `json:"max_memory"`
		MaxKeys        int64  `json:"max_keys"`
		MaxConnections int    `json:"max_connections"`
		MaxOpsPerSec   int    `json:"max_ops_per_sec"`
	}

	var plans []planRow
	for rows.Next() {
		var p planRow
		if err := rows.Scan(
			&p.ID, &p.Name, &p.Description, &p.PriceCents,
			&p.MaxMemory, &p.MaxKeys, &p.MaxConnections, &p.MaxOpsPerSec,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan plan")
			log.Printf("ERROR: ListPlans scan: %v", err)
			return
		}
		plans = append(plans, p)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to iterate plans")
		return
	}

	if plans == nil {
		plans = []planRow{}
	}

	// Cache aggressively — plan data changes rarely.
	w.Header().Set("Cache-Control", "public, max-age=3600")
	writeJSON(w, http.StatusOK, map[string]any{
		"plans": plans,
	})
}

// ---------------------------------------------------------------------------
// CreateCheckout — POST /api/v1/billing/checkout
// ---------------------------------------------------------------------------

type createCheckoutRequest struct {
	PlanID     string `json:"plan_id"`
	TenantID   string `json:"tenant_id"`
	SuccessURL string `json:"success_url"`
	CancelURL  string `json:"cancel_url"`
}

func (h *BillingHandler) CreateCheckout(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	userID := middleware.UserIDFromContext(r.Context())
	email := middleware.EmailFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	var req createCheckoutRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.PlanID == "" {
		writeError(w, http.StatusBadRequest, "plan_id is required")
		return
	}
	if req.PlanID == "free" {
		writeError(w, http.StatusBadRequest, "cannot checkout the free plan; use the downgrade flow instead")
		return
	}
	if req.TenantID == "" {
		writeError(w, http.StatusBadRequest, "tenant_id is required")
		return
	}
	if req.SuccessURL == "" || req.CancelURL == "" {
		writeError(w, http.StatusBadRequest, "success_url and cancel_url are required")
		return
	}

	// Verify tenant ownership.
	var ownerID string
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, req.TenantID).Scan(&ownerID)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}
	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	// Look up or create a Stripe customer by email.
	customerID, err := h.stripe.CreateOrGetCustomer(r.Context(), email, req.TenantID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to resolve Stripe customer")
		log.Printf("ERROR: CreateCheckout customer: %v", err)
		return
	}

	// Persist customer ID on the tenant row (best-effort, idempotent).
	h.pool.Exec(r.Context(), `
		UPDATE tenants SET stripe_customer_id = $1 WHERE id = $2
	`, customerID, req.TenantID) //nolint

	// Create Stripe Checkout session.
	checkoutURL, err := h.stripe.CreateCheckoutSession(
		r.Context(),
		req.TenantID,
		req.PlanID,
		customerID,
		req.SuccessURL,
		req.CancelURL,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create checkout session")
		log.Printf("ERROR: CreateCheckout session: %v", err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"checkout_url": checkoutURL,
	})
}

// ---------------------------------------------------------------------------
// GetUsageReport — GET /api/v1/billing/usage
// ---------------------------------------------------------------------------

// GetUsageReport returns a billable usage summary for a tenant and month.
// Query params:
//
//	tenant_id = string  (required)
//	month     = YYYY-MM (default: current UTC month)
func (h *BillingHandler) GetUsageReport(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	tenantID := r.URL.Query().Get("tenant_id")
	if tenantID == "" {
		writeError(w, http.StatusBadRequest, "tenant_id query parameter is required")
		return
	}

	// Verify ownership.
	var ownerID string
	err := h.pool.QueryRow(r.Context(), `
		SELECT user_id FROM tenants WHERE id = $1 AND deleted_at IS NULL
	`, tenantID).Scan(&ownerID)
	if err != nil {
		writeError(w, http.StatusNotFound, "tenant not found")
		return
	}
	if ownerID != userID {
		writeError(w, http.StatusForbidden, "you do not own this tenant")
		return
	}

	// Parse month.
	now := time.Now().UTC()
	month := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)

	if raw := r.URL.Query().Get("month"); raw != "" {
		parsed, err := time.Parse("2006-01", raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, "month must be in YYYY-MM format")
			return
		}
		month = parsed
	}

	report, err := h.usage.CalculateMonthlyUsage(r.Context(), tenantID, month)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to calculate usage")
		log.Printf("ERROR: GetUsageReport: %v", err)
		return
	}

	writeJSON(w, http.StatusOK, report)
}
