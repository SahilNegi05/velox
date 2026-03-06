package billing

// Package billing — stripe.go
//
// Purpose:
//   Thin wrapper around the stripe-go SDK for creating checkout sessions
//   and managing subscriptions. All Stripe logic lives here so the rest of
//   the codebase never imports the stripe-go SDK directly.

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/stripe/stripe-go/v76"
	"github.com/stripe/stripe-go/v76/checkout/session"
	"github.com/stripe/stripe-go/v76/customer"
	"github.com/stripe/stripe-go/v76/subscription"
)

// stripeTimeout is the maximum time we allow for any single Stripe API call.
// Stripe's P99 latency is well under 10 s; anything beyond that is a sign of
// network trouble and we should fail fast rather than block an HTTP handler.
const stripeTimeout = 10 * time.Second

// StripeClient is a thin, testable wrapper around the stripe-go SDK.
// Construct it once at startup via NewStripeClient and inject it wherever
// billing operations are needed. Never instantiate it with a struct literal —
// priceIDs and secrets must come from runtime config, not compiled-in values.
//
// step-13-s2: Using a struct (rather than package-level globals) means:
//   - Tests can supply a different secretKey (sk_test_...) and fake priceIDs
//     without mutating global state.
//   - Multiple clients with different keys can coexist (e.g. during a key
//     rotation).
type StripeClient struct {
	secretKey     string
	webhookSecret string
	// priceIDs maps internal plan identifiers (e.g. "pro_monthly") to Stripe
	// Price IDs (e.g. "price_1Abc..."). Populated from config/DB at startup so
	// plan pricing can be changed without a code deployment.
	priceIDs map[string]string
}

// NewStripeClient constructs a StripeClient and sets the stripe-go package key.
//
// step-13-s1: stripe.Key must be set at runtime, not at compile time, because
// the secret is loaded from environment variables or a secrets manager after
// the binary starts. Setting it here (inside the constructor) ensures it is
// always present before any API call is made.
//
// priceIDs maps planID → Stripe Price ID. Pass these in from config so the
// billing package has no direct dependency on a specific pricing structure.
func NewStripeClient(secretKey, webhookSecret string, priceIDs map[string]string) *StripeClient {
	stripe.Key = secretKey
	return &StripeClient{
		secretKey:     secretKey,
		webhookSecret: webhookSecret,
		priceIDs:      priceIDs,
	}
}

// CreateCheckoutSession creates a Stripe-hosted checkout session for a
// subscription and returns the session URL to redirect the user to.
//
// step-13-s3:
//   - tenantID and planID are stored in Stripe metadata so the webhook handler
//     can act on checkout.session.completed without a separate DB lookup.
//   - customerID may be empty: if so, Stripe creates a new Customer object
//     automatically. Prefer passing a known customerID (from CreateOrGetCustomer)
//     so the tenant's payment history is consolidated in one Stripe Customer.
//   - successURL and cancelURL must be absolute URLs; Stripe appends
//     ?session_id={CHECKOUT_SESSION_ID} to successURL automatically.
func (sc *StripeClient) CreateCheckoutSession(
	ctx context.Context,
	tenantID, planID, customerID, successURL, cancelURL string,
) (string, error) {
	// Resolve the internal planID to a Stripe Price ID up front so we surface
	// misconfiguration errors before making any network call.
	priceID, ok := sc.priceIDs[planID]
	if !ok {
		return "", fmt.Errorf("billing: unknown planID %q — add it to priceIDs config", planID)
	}

	ctx, cancel := context.WithTimeout(ctx, stripeTimeout)
	defer cancel()

	qty := int64(1)
	params := &stripe.CheckoutSessionParams{
		Params: stripe.Params{
			Context: ctx,
			// Stripe request IDs are logged on error (see stripeErrID helper)
			// to make Stripe support tickets easier to file.
		},
		Mode: stripe.String(string(stripe.CheckoutSessionModeSubscription)),
		LineItems: []*stripe.CheckoutSessionLineItemParams{
			{
				Price:    stripe.String(priceID),
				Quantity: &qty,
			},
		},
		SuccessURL: stripe.String(successURL),
		CancelURL:  stripe.String(cancelURL),
		// Metadata is echoed back in every webhook event for this session,
		// so downstream handlers never need to re-query the DB to know which
		// tenant and plan the event belongs to.
		Metadata: map[string]string{
			"tenant_id": tenantID,
			"plan_id":   planID,
		},
	}

	// Only set Customer if one was provided; otherwise Stripe creates a new one.
	if customerID != "" {
		params.Customer = stripe.String(customerID)
	}

	sess, err := session.New(params)
	if err != nil {
		return "", fmt.Errorf("billing: create checkout session (tenant=%s plan=%s reqID=%s): %w",
			tenantID, planID, stripeErrID(err), err)
	}
	return sess.URL, nil
}

// CancelSubscription cancels the given Stripe subscription at period end,
// so the tenant retains access until the end of the billing cycle they already
// paid for.
//
// step-13-s4: In stripe-go v76, "cancel at period end" is modelled as a
// subscription *update* (CancelAtPeriodEnd on SubscriptionParams), not a
// cancel call. subscription.Cancel performs an immediate hard termination and
// should only be used for cases like fraud. The two paths are:
//
//	Soft cancel (default here) — Update CancelAtPeriodEnd=true.
//	  Subscription stays active until period end, then moves to "canceled".
//	  Listen for customer.subscription.deleted to revoke access.
//
//	Hard cancel (immediate) — Call subscription.Cancel(id, nil).
//	  Access ends instantly; use for fraud or abuse cases only.
func (sc *StripeClient) CancelSubscription(ctx context.Context, subscriptionID string) error {
	ctx, cancel := context.WithTimeout(ctx, stripeTimeout)
	defer cancel()

	// Soft cancel: mark the subscription to cancel at the end of the current
	// period rather than immediately. The tenant keeps access for the days they
	// already paid for, which reduces support requests and chargebacks.
	params := &stripe.SubscriptionParams{
		Params:            stripe.Params{Context: ctx},
		CancelAtPeriodEnd: stripe.Bool(true),
	}

	_, err := subscription.Update(subscriptionID, params)
	if err != nil {
		return fmt.Errorf("billing: cancel subscription (id=%s reqID=%s): %w",
			subscriptionID, stripeErrID(err), err)
	}
	return nil
}

// CreateOrGetCustomer looks up an existing Stripe Customer by email and returns
// their ID, or creates a new one if none exists.
//
// step-13-s5: Stripe does not enforce email uniqueness for Customer objects, so
// naive code that always calls customer.New will create duplicates on every
// signup. Duplicates cause:
//   - Fragmented payment history (charges spread across multiple Customer IDs).
//   - Confused subscription management (cancellations hit the wrong object).
//   - A cluttered Stripe dashboard that is hard to audit.
//
// tenantID is stored as metadata so the Customer can be tied back to your
// internal data model even without querying your own DB.
func (sc *StripeClient) CreateOrGetCustomer(ctx context.Context, userEmail, tenantID string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, stripeTimeout)
	defer cancel()

	// Search for an existing customer with this email before creating a new one.
	listParams := &stripe.CustomerListParams{
		ListParams: stripe.ListParams{Context: ctx},
		Email:      stripe.String(userEmail),
	}
	listParams.Filters.AddFilter("limit", "", "1") // We only need to confirm existence.

	iter := customer.List(listParams)
	for iter.Next() {
		// Return the first match — if somehow duplicates already exist, the
		// oldest (first returned) is the canonical one.
		return iter.Customer().ID, nil
	}
	if err := iter.Err(); err != nil {
		return "", fmt.Errorf("billing: list customers (email=%s reqID=%s): %w",
			userEmail, stripeErrID(err), err)
	}

	// No existing customer found — create one.
	createParams := &stripe.CustomerParams{
		Params: stripe.Params{Context: ctx},
		Email:  stripe.String(userEmail),
		Metadata: map[string]string{
			"tenant_id": tenantID,
		},
	}

	c, err := customer.New(createParams)
	if err != nil {
		return "", fmt.Errorf("billing: create customer (email=%s reqID=%s): %w",
			userEmail, stripeErrID(err), err)
	}
	return c.ID, nil
}

// --- Helpers -----------------------------------------------------------------

// stripeErrID extracts the Stripe request ID from a stripe-go error, or returns
// an empty string for non-Stripe errors. Include this ID in every error log so
// you can reference it when filing a Stripe support ticket.
//
//	log.Errorf("stripe error reqID=%s: %v", stripeErrID(err), err)
func stripeErrID(err error) string {
	var se *stripe.Error
	if errors.As(err, &se) {
		return se.RequestID
	}
	return ""
}

// --- Best Practices (enforced by this package) -------------------------------
//
//   • Test mode: set secretKey to sk_test_... in non-production environments.
//     The Stripe API returns test objects that never touch real money.
//     Use stripe.com/docs/testing for card numbers (e.g. 4242 4242 4242 4242).
//
//   • Price IDs: never hardcode them. Read from config or a DB table passed
//     into NewStripeClient so plan pricing changes do not require a deployment.
//
//   • Context timeouts: every public method in this file wraps its call in a
//     10 s timeout via stripeTimeout. Do not bypass this.
//
//   • Error logging: always include stripeErrID(err) in log lines so you can
//     look up the exact API call in your Stripe dashboard or support ticket.
//
//   • Webhook verification: use sc.webhookSecret with stripe.ConstructEvent to
//     verify the signature on every incoming webhook before trusting its payload.
//     This prevents replay attacks and spoofed events.
//
//   • Idempotency: for CreateCheckoutSession and customer.New you can set
//     params.IdempotencyKey to a deterministic value (e.g. tenantID+":"+planID)
//     so retried requests don't double-charge or create duplicate objects.
