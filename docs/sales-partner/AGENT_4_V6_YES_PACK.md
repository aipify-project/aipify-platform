# Agent 4 — V6 YES pack (no apply / no flag flip in this job)

Consolidated activation pack. **This task did not apply SQL or flip gates.**

## Environment split

| Environment | Allowed without extra YES | Requires named YES |
|-------------|---------------------------|--------------------|
| Code / Preview | Merge ordinary code | — |
| Staging Core | — | Each SQL + writer/send gate below |
| Production Core | — | Separate Production YES after Staging proof |

## Named gates (order)

1. `AIPIFY.SALES_PARTNER.COMMERCIAL.BRANDING.SQL.APPLY.YES` — Staging then Production  
   File: `docs/platform/sql-candidates/sales_partner_program_branding_v1.sql`  
   SHA256: `b86bfcee2c4441cb38fb8aff488ef753ccf61e57137939f8c43a09f7915d32fe`  
   Then flip `SALES_PARTNER_BRANDING_WRITES_ACTIVATED` only after RPC read-back.
2. `AIPIFY.SALES_PARTNER.PRODUCT_OF_AIPIFY.ATTRIBUTION.PERSISTENCE.YES`  
   File: `supabase/migrations/candidates/20261129000000_sales_partner_product_of_aipify_attribution_persistence_v1.sql`  
   SHA256: `006f1c3fe524e5e00b365af5dc54330243eae4101cabcabe306ab9ebc3548fcc`  
   Then `SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED` and shared `AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED` as a **separate** YES if Platform analytics should count.
3. `AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.STAGING.SEND.YES`  
   Single owner-approved recipient. No mass send. Core outbox only (Agent 3).
4. `AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.SEND.YES` — Production send after Staging transport accept evidence.
5. Marketing materials Production writers / storage / embed — existing #571 gates. Do not reapply MM SQL.

## Preflight

- Confirm SHA256 of SQL files matches this pack.
- Confirm constants are still `false`.
- Confirm RLS: revoke public/anon/authenticated; security definer only.
- Tenant scope resolved server-side; admin-only writes.
- Rollback: drop functions/table for branding; stop RPC writes for attribution; flip constants false.
- Ledger: record YES_REF, env, applied_at, applied_by, postflight.

## Email Staging test plan (named recipient)

See `SALES_PARTNER_EMAIL_STAGING_TEST_PLAN` in `lib/sales-partner-commercial-product/email-outbox-contract.ts`.

Missing authenticated Staging session: **documented**. Do not resume Staging-login in this job. Controlled alternative for later owner YES: Platform-privileged preview session already used for Vercel SSO (`vercel curl`) plus a one-address Core outbox send after gate 3.

## Legal pages

Public drafts at `/privacy` `/terms` `/cookies` `/subscription-refund` `/dpa`.  
Internal unverified items: `docs/legal/AIPIFY_LEGAL_PUBLIC_PAGES_REVIEW_PACK_V6.md`.  
Owner legal review required before treating drafts as final terms.

## Non-goals

- No SQL apply, no flag flip, no #584 merge, no parallel mailer, no Stripe invention, no Kompis public-chain edits, no new users, no Production testwrites.
