# Stripe test-mode — first authorized test payment YES Package V4

**STATUS: OWNER YES EXISTS · PREFLIGHT BLOCKED (Preview Stripe test credentials missing)**

Owner authorized one isolated Stripe test-mode Checkout (V5). Payment was **not** run because
isolation/test-mode could not be proven for Staging/Preview.

## Blocker (exact)

Vercel project `aipify-platform` (`prj_tPgcqwgUAAkGvBy802arVXVYf1fv`):

| Key | Preview | Production |
|-----|---------|------------|
| `STRIPE_SECRET_KEY` | MISSING | present — **do not use for Staging test** |
| `STRIPE_WEBHOOK_SECRET` | MISSING | present — **do not use for Staging test** |
| `AIPIFY_APP_COMMERCE_TEST_CHECKOUT` | MISSING | N/A (Production checkout always closed in code) |

Local agent environment: all Stripe keys MISSING.

## Exact owner setup (Preview only)

1. Stripe Dashboard → **Test mode** → create/select test webhook endpoint  
   URL: `https://<preview-host>/api/webhooks/stripe`
2. Vercel → Project → Settings → Environment Variables → **Preview**:
   - `STRIPE_SECRET_KEY` = `sk_test_…` (never `sk_live_`)
   - `STRIPE_WEBHOOK_SECRET` = `whsec_…` from the test endpoint
   - `AIPIFY_APP_COMMERCE_TEST_CHECKOUT` = `1`
3. Redeploy Preview. Confirm server sees `sk_test_` via `isStripeSecretTestMode` (no secret logging).
4. Ensure one published commerce offer has `stripe_price_id` starting with `price_` (test Price).
5. Re-invoke Agent 1 for **one** authorized test Checkout only.

## Routes / gates (repo facts)

- Webhook: `app/api/webhooks/stripe/route.ts` → `STRIPE_WEBHOOK_SECRET`
- Commerce checkout: `lib/app-commerce/create-commerce-checkout.ts` + `checkout-policy.ts`
- Production checkout: always closed (`production_checkout_closed`)
- `purchaseCtaAllowed=false` remains until separate LIVE YES

## Exact owner YES line (already granted for Staging test; re-confirm if env changes)

```
YES STRIPE TEST-MODE FIRST PAYMENT
on isolated test credentials only (sk_test / whsec test).
No Production LIVE keys. No purchase CTA. No payout.
One authorized test Checkout + signed webhook on Staging/preview only.
```
