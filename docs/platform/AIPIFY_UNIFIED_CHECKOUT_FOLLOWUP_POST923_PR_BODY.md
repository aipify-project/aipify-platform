## Summary
Single follow-up after **#923 (merged)**. Adds only what is missing on `main`:

- Shared **UnifiedCheckoutPanel** — public `/start` + APP catalog checkout
- Design Pack Stripe **TEST** bind documentation + Staging CSP SQL candidate (not applied in this PR)
- Finance RLS P0 sealed YES-pack (**SQL_APPLIED=false** — separate owner YES before Production apply)
- Stripe LIVE owner price manifest V1 (`lib/app-commerce/stripe-live-owner-price-manifest-v1.ts`) — reference + proof evaluators; **no LIVE charge activation**

Does **not** reopen #923. No duplicate checkout components.

## Owner approvals
- `OWNER_APPROVED_CHECKOUT_MERGE` — ordinary squash merge + deploy when CI/Vercel green
- Paid Production checkout / LIVE Stripe Core bind — **not** authorized by this PR alone

## Test plan
- [ ] CI green
- [ ] `npx tsx --test lib/unified-checkout/unified-checkout.view-model.test.ts`
- [ ] `npx tsx --test lib/app-commerce/stripe-live-owner-price-manifest-v1.test.ts`
- [ ] Both Production Vercel projects SUCCESS after merge to `main`