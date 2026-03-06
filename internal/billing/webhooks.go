package billing

import (
	"encoding/json"
	"io"
	"log"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stripe/stripe-go/v76"
	"github.com/stripe/stripe-go/v76/webhook"
)

// TenantManager interfaces with the tenant management package to enforce billing actions.
type TenantManager interface {
	ChangePlan(tenantID, planID string) error
	SuspendTenant(id, reason string) error
}

// WebhookHandler processes incoming Stripe webhook events idempotently.
type WebhookHandler struct {
	sc      *StripeClient
	pool    *pgxpool.Pool
	manager TenantManager
}

// NewWebhookHandler returns a handler configured for processing stripe webhooks.
func NewWebhookHandler(sc *StripeClient, pool *pgxpool.Pool, manager TenantManager) *WebhookHandler {
	return &WebhookHandler{
		sc:      sc,
		pool:    pool,
		manager: manager,
	}
}

// HandleWebhook is the http.HandlerFunc that verifies, parses and delegates stripe actions.
func (h *WebhookHandler) HandleWebhook(w http.ResponseWriter, r *http.Request) {
	// 1. Read body precisely for signature verification. Do not use Decoder.
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Cannot read body", http.StatusBadRequest)
		return
	}

	// 2. Verify signature.
	sig := r.Header.Get("Stripe-Signature")
	event, err := webhook.ConstructEvent(body, sig, h.sc.webhookSecret)
	if err != nil {
		http.Error(w, "Invalid signature", http.StatusBadRequest)
		return
	}

	// 3. Idempotency guard: persist event ID before acting.
	_, err = h.pool.Exec(r.Context(), `
		INSERT INTO processed_webhook_events (stripe_event_id)
		VALUES ($1)
	`, event.ID)
	if err != nil {
		// Event was already processed or uniqueness failed; return 200 OK immediately
		w.WriteHeader(http.StatusOK)
		return
	}

	// 4. Route by event.Type
	switch event.Type {
	case "checkout.session.completed":
		var session stripe.CheckoutSession
		if err := json.Unmarshal(event.Data.Raw, &session); err != nil {
			log.Printf("[Webhook] failed to parse checkout session: %v", err)
			break
		}

		tenantID := session.Metadata["tenant_id"]
		planID := session.Metadata["plan_id"]

		subID := ""
		if session.Subscription != nil {
			subID = session.Subscription.ID
		}
		custID := ""
		if session.Customer != nil {
			custID = session.Customer.ID
		}

		// Update tenant db mapping.
		_, err = h.pool.Exec(r.Context(), `
			UPDATE tenants 
			SET stripe_subscription_id = $1, stripe_customer_id = $2
			WHERE id = $3
		`, subID, custID, tenantID)
		if err != nil {
			log.Printf("[Webhook] DB update failed for tenant %s: %v", tenantID, err)
		}

		// Apply quota rules by transitioning plan.
		if err := h.manager.ChangePlan(tenantID, planID); err != nil {
			log.Printf("[Webhook] ChangePlan failed for tenant %s: %v", tenantID, err)
		}

		// Log for further analytics collection.
		log.Printf("[Webhook] Quota upgrade processed for tenant %s. (TODO: Emit Analytics)", tenantID)

	case "invoice.payment_failed":
		var invoice stripe.Invoice
		if err := json.Unmarshal(event.Data.Raw, &invoice); err != nil {
			log.Printf("[Webhook] failed to parse invoice: %v", err)
			break
		}

		if invoice.Customer != nil {
			var tenantID string
			err := h.pool.QueryRow(r.Context(), `
				SELECT id FROM tenants WHERE stripe_customer_id = $1
			`, invoice.Customer.ID).Scan(&tenantID)
			if err == nil {
				// Provide grace period before suspend.
				_, err = h.pool.Exec(r.Context(), `
					UPDATE tenants SET grace_period_ends_at = NOW() + INTERVAL '3 days' WHERE id = $1
				`, tenantID)
				if err != nil {
					log.Printf("[Webhook] Failed to set grace period for tenant %s: %v", tenantID, err)
				}
				log.Printf("[Webhook] Payment failed for tenant %s. (TODO: Send email notification)", tenantID)
			}
		}

	case "customer.subscription.deleted":
		var sub stripe.Subscription
		if err := json.Unmarshal(event.Data.Raw, &sub); err != nil {
			log.Printf("[Webhook] failed to parse subscription: %v", err)
			break
		}

		if sub.Customer != nil {
			var tenantID string
			err := h.pool.QueryRow(r.Context(), `
				SELECT id FROM tenants WHERE stripe_customer_id = $1
			`, sub.Customer.ID).Scan(&tenantID)
			if err == nil {
				// Prevent silent failure: Downgrade to lowest level first.
				if err := h.manager.ChangePlan(tenantID, "free"); err != nil {
					log.Printf("[Webhook] failed to downgrade tenant %s: %v", tenantID, err)
				}

				// Assert potential hard eviction criteria.
				var currentMemory int64
				err = h.pool.QueryRow(r.Context(), `
					SELECT current_memory FROM metrics_snapshots WHERE tenant_id = $1 ORDER BY captured_at DESC LIMIT 1
				`, tenantID).Scan(&currentMemory)
				// E.g. Check for > 25MB condition
				if err == nil && currentMemory > 25*1024*1024 {
					if err := h.manager.SuspendTenant(tenantID, "payment_failed"); err != nil {
						log.Printf("[Webhook] failed to suspend tenant %s: %v", tenantID, err)
					}
				}
			}
		}

	default:
		// Unsupported stripe event types properly bypassed.
	}

	// Important to acknowledge parsing successfully otherwise stripe starts retries hook endlessly.
	w.WriteHeader(http.StatusOK)
}
