# AIPIFY_COMMERCIAL_REVENUE_OPERATIONAL_ACTIVATION_MASTER_V5

## Purpose

Operational activation on **Staging only**: apply service_role EXECUTE grants, then attempt one
authorized Stripe **test-mode** Checkout with a signed webhook. Production stays fail-closed.

## Baseline

- #552 merge `3580b2d74` · fixture runtime LIVE · 125 commercial tests at V4
- Foundation Prod `20261128213429` · Staging `20261128201827`
- Snapshot Staging `20261128213534` · Production snapshot **not** applied

## Phase A — Staging EXECUTE grants (APPLIED)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql` |
| SHA-256 | `d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e` |
| Project | Staging `auedugihkduoaikfusqe` |
| Ledger | `20261128224952` |
| Grants | `service_role` EXECUTE on capacity / activate / snapshot |
| anon / authenticated / PUBLIC | **0** EXECUTE |
| Production | unchanged (snapshot_fn=0; no end-user EXECUTE) |

Smoke: `get_sales_partner_program_license_snapshot(null)` → `{ ok:false, error:"tenant_required" }`.

## Phase B–C — Stripe test-mode (BLOCKED)

Owner YES exists for one isolated test Checkout, but **preflight fails isolation proof**:

| Env var | Preview | Production |
|---------|---------|------------|
| `STRIPE_SECRET_KEY` | **MISSING** | present (do not use / do not decrypt for Staging test) |
| `STRIPE_WEBHOOK_SECRET` | **MISSING** | present (Production only) |
| `AIPIFY_APP_COMMERCE_TEST_CHECKOUT` | not configured | N/A (Production checkout always closed) |
| `STRIPE_PRICE_ID_*` / catalog `stripe_price_id` | unknown / not verified for Staging | — |

Webhook route: `POST /api/webhooks/stripe` (signature via `STRIPE_WEBHOOK_SECRET`).
Checkout gate: `lib/app-commerce/checkout-policy.ts` — Production always closed; preview needs
`AIPIFY_APP_COMMERCE_TEST_CHECKOUT=1` and `sk_test_` secret (`isStripeSecretTestMode`).

### Exact owner action (one concrete step)

Add to Vercel project `aipify-platform` **Preview** (not Production):

1. `STRIPE_SECRET_KEY` = Stripe **test** secret (`sk_test_…`)
2. `STRIPE_WEBHOOK_SECRET` = Stripe **test** endpoint signing secret (`whsec_…`)
3. `AIPIFY_APP_COMMERCE_TEST_CHECKOUT` = `1`
4. Point Stripe **test** webhook to the Preview URL + `/api/webhooks/stripe`
5. Ensure a published catalog offer has an authorized `price_…` test Price id

Then re-run Agent 1 V5 Stripe phase for **one** test Checkout only.

## Status vocabulary

| Label | V5 |
|-------|----|
| CODE_READY | YES |
| INTEGRATION_READY | YES (fixtures) |
| STAGING_SQL_APPLIED | YES (EXECUTE grants) |
| STRIPE_TEST_PAYMENT_VERIFIED | **NO** (Preview Stripe test credentials missing) |
| LIVE_FAIL_CLOSED | YES (Production writers closed) |
| E2E_VERIFIED | NO |
| COMPLETE | NO |

## Remaining YES

1. Preview Stripe test credentials (owner env action above) → then one test Checkout
2. Production snapshot SQL (V3 package)
3. Production EXECUTE grants (same SHA; after snapshot)
4. Stripe LIVE / live checkout / purchase CTA / percent / payout / VAT SoR / catalog rates
