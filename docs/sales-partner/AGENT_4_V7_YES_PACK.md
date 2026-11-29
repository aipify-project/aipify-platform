# Agent 4 — V7 YES pack (no apply / no flag flip in this job)

Read-only preflight against Aipify Core. **This task did not apply SQL, flip gates, send mail, or open Production writers.**

## Environment split

| Environment | Project ref | Allowed without extra YES | Requires named YES |
|-------------|-------------|---------------------------|--------------------|
| Code / Preview | Vercel both apps | Merge ordinary code | — |
| Staging Core | `auedugihkduoaikfusqe` | Read-only | Each SQL + writer/send gate below |
| Production Core | `qbcqoixhrvhnuwphefvw` | Read-only | Separate Production YES after Staging proof |

## Preflight facts (2026-11-29)

- Branding table `sales_partner_program_branding`: **absent** Staging and Production.
- Branding SQL candidate still stubs that `raise sales_partner_branding_not_activated`.
- Product of Aipify attribution persistence candidate: **not applied**. Production `schema_migrations` already has `20261129000000` for `implementation_blueprint_phase108_customer_journey_intelligence.sql` — **do not apply the candidate under that version**.
- Marketing materials: `csp_sales_materials` (+ versions) and `mm_material_categories` / `mm_material_favorites` **present** on Production. **Do not reapply** #571 / MM V2 SQL.
- MM Production writers/storage/embed constants remain `false`.
- Email transport: `SELLER_COMM_EMAIL_TRANSPORT_ALLOWED=false`, `SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED=false`, SP send flags `false`.
- Authenticated Staging login: **not attempted**. Controlled send proof remains `vercel curl` + one-address Core outbox after gate 3.

## Named gates (order)

### 1. Branding SQL — Staging then Production

- Name: `AIPIFY.SALES_PARTNER.COMMERCIAL.BRANDING.SQL.APPLY.YES`
- File: `docs/platform/sql-candidates/sales_partner_program_branding_v1.sql`
- SHA256: `b86bfcee2c4441cb38fb8aff488ef753ccf61e57137939f8c43a09f7915d32fe`
- Dependencies: auth membership helper used by APP branding route; no MM SQL.
- Preflight: SHA match; table absent; constants false; revoke public/anon/authenticated.
- Apply: replace stub RPC bodies with membership-checked get/upsert (same YES). No seed rows.
- Postflight: `get_sales_partner_program_branding` returns JSON for the caller org only; cross-tenant denied; ledger YES_REF / env / applied_at / applied_by.
- Then, **only after RPC read-back**, flip `SALES_PARTNER_BRANDING_WRITES_ACTIVATED`.
- Rollback (this YES): set writer constant false. **No DROP / no delete** without a separate named YES.

### 2. Product of Aipify attribution persistence

- Name: `AIPIFY.SALES_PARTNER.PRODUCT_OF_AIPIFY.ATTRIBUTION.PERSISTENCE.YES`
- File: `supabase/migrations/candidates/20261129000000_sales_partner_product_of_aipify_attribution_persistence_v1.sql`
- Content SHA256: `006f1c3fe524e5e00b365af5dc54330243eae4101cabcabe306ab9ebc3548fcc`
- **Apply version must be a new unused timestamp** (not `20261129000000`).
- Then `SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED`.
- Shared `AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED` is a **separate** YES.
- Rollback: stop RPC writes / flip constants false. No DROP without a separate YES.

### 3. Email Staging send (one recipient)

- Name: `AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.STAGING.SEND.YES`
- Exact recipient required in the YES text.
- Core outbox only (Agent 3). No mass send. No new users. No Staging login project.
- Then `SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED` for that environment only.

### 4. Email Production send

- Name: `AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.SEND.YES`
- Requires Staging transport-accept evidence (provider message id).
- Then `SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED`.

### 5. Marketing materials Production (existing #571 — do not reapply schema)

| Gate | Constant | Status |
|------|----------|--------|
| Production writers | `MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES` | false |
| Production storage | `MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES` | false |
| Public embed | `MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED` | false |

Ledger versions already on Production: `20261129002137`, `20261129002438`. Staging writers/storage YES remains Staging-bound only.

## Email Staging test plan

See `SALES_PARTNER_EMAIL_STAGING_TEST_PLAN` in `lib/sales-partner-commercial-product/email-outbox-contract.ts`.

## Legal

Public drafts remain drafts until owner legal YES (not this pack). See `docs/legal/AIPIFY_LEGAL_PUBLIC_PAGES_REVIEW_PACK_V7.md`.

## Non-goals

No SQL apply, no flag flip, no #584 merge, no parallel mailer, no Stripe invention, no Kompis public-chain edits, no new users, no Production testwrites, no DROP.
