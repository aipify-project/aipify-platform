# Stripe test-mode — first authorized test payment YES Package V4

**APPLY_BLOCKED_UNTIL_OWNER_YES**

This package does **not** enable Production Stripe LIVE, live Checkout Session
creation on Production, or purchase CTA. It authorizes an isolated Stripe
**test-mode** credential set + one controlled test payment for QA.

## Preconditions (already verified)

| Item | Status |
|------|--------|
| Commercial fixture runtime (`runIsolatedPaymentRuntime`) | CODE_READY |
| Production foundation SQL | Applied `20261128213429` |
| Staging snapshot SQL | Applied `20261128213534`, 0 EXECUTE |
| EXECUTE grants | NOT applied (separate YES) |
| purchaseCtaAllowed | false (code-locked) |

## Owner setup recipe (no secrets in this doc)

1. Create / select a Stripe **test-mode** account (or test workspace) dedicated to Aipify commercial QA.
2. In Vercel / secrets store, configure **test** keys only (names illustrative — do not paste values):
   - `STRIPE_SECRET_KEY` = `sk_test_…`
   - `STRIPE_WEBHOOK_SECRET` = `whsec_…` (from a test endpoint)
   - Optional publishable `pk_test_…` for APP surfaces owned by Agent 2
3. Point a **test** webhook endpoint at the staging/preview webhook route; verify signature with the test `whsec`.
4. Confirm `livemode=false` on all events; Production rejects `livemode=true` while LIVE wiring is off.
5. Do **not** create live products/prices; use fixture mapping or explicitly approved test Price ids.

## Exact owner YES line (copy)

```
YES STRIPE TEST-MODE FIRST PAYMENT
on isolated test credentials only (sk_test / whsec test).
No Production LIVE keys. No purchase CTA. No payout.
One authorized test Checkout + signed webhook on Staging/preview only.
```

## First authorized test payment checklist

1. Owner YES above recorded
2. Test credentials configured (never committed)
3. EXECUTE grants YES applied on Staging (if Core hydrate required)
4. Agent 2 APP surface uses existing DTOs with `purchaseCtaAllowed=false` until checkout LIVE YES
5. Run one test Checkout → webhook `invoice.paid` → entitlement active → receipt readable
6. Capture evidence: session id (cs_test_…), event id, tenant id, amount/currency — no secrets

## Explicitly still blocked after this YES

- Production Stripe LIVE / `sk_live_`
- Production live Checkout Session creation
- Purchase CTA (`purchaseCtaAllowed`)
- Percent commission activation / payout automation
- Fabricated invoices / real invoice send
