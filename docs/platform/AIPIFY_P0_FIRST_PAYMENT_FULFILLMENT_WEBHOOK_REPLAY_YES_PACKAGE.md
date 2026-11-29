# P0 — First LIVE payment fulfillment: webhook destination + event replay

**APPLY_BLOCKED_UNTIL_OWNER_YES — PREPARED_ONLY**  
**No new charge. No refund. No manual free license. No Lifetime / Kompis mutation.**  
**Purchase already succeeded 2026-11-29 ~15:31–15:32 UTC (Starter 499 NOK).**  
**CUSTOMER_ORG_ID:** `32d748eb-9a66-4174-a416-18a813610d3e`  
**LIVE price:** `price_1Uh7ejJYPkrdM68VJQBydK4H` · **LIVE product:** `prod_ViYmbLiCW9Ziyi`

---

## Root cause (documented)

Stripe LIVE Checkout completed. Buyer returned to APP (`app.aipify.ai`).  
Production function logs in the purchase window show auth/return traffic and **zero** `POST /api/webhooks/stripe` deliveries.  
Core Production (`qbcqoixhrvhnuwphefvw`) still has:

- `payment_events` today = **0** Stripe rows (only legacy Klarna trial placeholder)
- `sales_partner_program_licenses` for buyer org = **0**
- `sales_partner_programs` / paid activations = **0**

Endpoint reachability proof: unsigned POST to `https://app.aipify.ai/api/webhooks/stripe` returns **401** `Webhook signature required` (route live; Vercel SSO is `all_except_custom_domains`).  
**Activate RPC + snapshot RPC already installed** — no Production activate SQL re-apply required for fulfillment.

Therefore Core empty is a **delivery/config defect**, not proof that payment failed.

---

## Named YES lines (sign separately)

### 1) LIVE webhook destination (required)

Configure Stripe Dashboard → Developers → Webhooks → **LIVE mode**:

| Field | Exact value |
|-------|-------------|
| Endpoint URL | `https://app.aipify.ai/api/webhooks/stripe` |
| API version | Account default (do not point at Preview / `*.vercel.app` / apex-only unless also dual-posted) |
| Signing secret | Must match Production `aipify-platform` env `STRIPE_WEBHOOK_SECRET` |
| Events (minimum) | `checkout.session.completed`, `invoice.payment_succeeded`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted` |

```
YES_STRIPE_LIVE_WEBHOOK_DESTINATION
URL=https://app.aipify.ai/api/webhooks/stripe
secret_matches_aipify-platform_STRIPE_WEBHOOK_SECRET
events=checkout.session.completed,invoice.payment_succeeded,invoice.paid,customer.subscription.updated,customer.subscription.deleted
No Preview URL. No new charge. No Kompis/Lifetime change.
```

### 2) Resend the existing paid event (required — no new purchase)

In Stripe LIVE → the existing Checkout Session / Events for this payment → **Resend**  
`checkout.session.completed` (and `invoice.payment_succeeded` / `invoice.paid` if present).

Idempotency: Core `activate_sales_partner_commercial_license_from_payment` keys on `payment_ref` (Stripe `evt_…`). Same event resend is safe.

```
YES_STRIPE_LIVE_EVENT_RESEND_EXISTING_PAYMENT
org=32d748eb-9a66-4174-a416-18a813610d3e
price=price_1Uh7ejJYPkrdM68VJQBydK4H
product=prod_ViYmbLiCW9Ziyi
action=resend_existing_checkout.session.completed_and_invoice_paid_events
No new Checkout. No new charge. No refund. No manual license grant.
```

### 3) Production SQL

```
YES_PROD_SQL_ACTIVATE_REPLAY
NOT_REQUIRED
activate_sales_partner_commercial_license_from_payment + get_sales_partner_program_license_snapshot already present on qbcqoixhrvhnuwphefvw
```

Do **not** apply a manual license insert SQL. Do **not** replay SQL A.

---

## Post-resend verification (agent / owner)

After YES 1 + YES 2 and green deploy of fulfillment PR:

1. Core: ≥1 `payment_events` Stripe row; ≥1 `sales_partner_program_licenses` active Starter; `max_active_sellers=10`; `sales_partner_programs.kind=tenant_commercial`
2. APP: Sales Partner menu + Mine produkter (paid license entitlement path)
3. APP Abonnement / Fakturaer: Stripe hosted invoice PDF URL present; next billing from Stripe subscription period
4. Lifetime Unonight subscription row unchanged (`plan_key=lifetime`, `provider=manual`)
5. Platform Admin customer invoices / economy surfaces show the Stripe invoice when cus_* bound
6. No second charge on the customer

---

## Out of scope until fulfillment verified

- Embedded Checkout LIVE switch (separate activation YES)
- Merging Product Center / store UX (#639) as “complete” before Core license exists
- Asking the owner to buy again
