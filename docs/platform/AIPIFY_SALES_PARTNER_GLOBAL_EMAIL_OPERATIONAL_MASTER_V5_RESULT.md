AIPIFY_SALES_PARTNER_GLOBAL_EMAIL_OPERATIONAL_MASTER_V5 — RESULT
Agent 4 | aipify-project/aipify-platform
Date: 2026-11-29
Brief: /Users/veltrix/Downloads/AGENT_4_SALES_PARTNER_GLOBAL_EMAIL_OPERATIONAL_MASTER_V5.text
Worktree: /Users/veltrix/Development/wt-agent4-sp-global-email-v5-20261129
Branch: feat/sales-partner-global-email-operational-master-v5
PR: https://github.com/aipify-project/aipify-platform/pull/597 (MERGED)
Merge SHA: 890ef3a963e85161e3fcd881d9c128355f87d396
#584: NOT MERGED

============================================================
BASELINE
============================================================
origin/main tip at branch start: a739f2c3e
V4 (#590) + follow-ups on main — not duplicated
MM #571 writers/storage/embed/enterprise remain fail-closed
Agent 1 owns catalog/Stripe/license/prices; Agent 3 owns messaging transport

============================================================
GATES
============================================================
CODE_READY: PASS
INTEGRATION_READY: PARTIAL — writers/send/attribution SQL need separate YES + Agent 1 SoR
LIVE: PASS — Production READY both projects for #597
OPERATIONAL: PARTIAL — preview/renderer/dispatch contract ready; send/persist fail-closed
E2E_VERIFIED: BLOCKED — no Staging send YES / no licensed tenant purchase / no transport accept
COMPLETE: NO

============================================================
PRODUCTION
============================================================
aipify-platform (app.aipify.ai):
  dpl_2ACyA7wzEE8QFRnEdsZzLtHGqNGs  READY  sha=890ef3a96 (#597)
aipify-platform-iz5z (aipify.ai):
  dpl_5CM5MNjwRqZQza9XDb6fMBqS7aWM  READY  sha=890ef3a96 (#597)

============================================================
DELIVERED (V5 delta)
============================================================
A. White-label
  Branding SQL candidate unchanged SHA b86bfcee2c4441cb38fb8aff488ef753ccf61e57137939f8c43a09f7915d32fe
  Writers remain fail-closed (SALES_PARTNER_BRANDING_WRITES_ACTIVATED=false)
  Consolidated YES pack: docs/sales-partner/AGENT_4_V5_YES_PACK.md

B. Global system email engine
  lib/sales-partner-commercial-product/email-engine.ts — dispatch, idempotency, evidence gates
  commission_paid requires settlement evidence (earned ≠ paid)
  invoice_receipt requires Agent 1 billing evidence
  subscription welcome requires license evidence
  New templates: invoice_receipt, payment_recovery, employee_invitation,
    employee_invitation_accepted, seller_capacity_reminder
  APIs:
    POST /api/app/sales-partner/email/preview — preview only
    POST /api/app/sales-partner/email/staging-send — 423 until Staging YES
  Email admin panel: category/audience labels + delivery honesty (7 locales)
  SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED=false
  SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED=false

C. Product of Aipify / Analytics
  Attribution SQL candidate:
    supabase/migrations/candidates/20261129000000_sales_partner_product_of_aipify_attribution_persistence_v1.sql
    SHA 006f1c3fe524e5e00b365af5dc54330243eae4101cabcabe306ab9ebc3548fcc
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED=false
  Shared click redirect remains LIVE; Platform analytics remain honest unavailable (null ≠ 0)
  AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED=false

D. Marketing materials
  #571 Production writers/storage/embed gates unchanged (fail-closed)
  No Production upload/testwrite in this job

E. Sales Partner journey
  Checkout / catalog price truth still Agent 1 — fail-closed purchase UI
  Free CSP remains separate from tenant_commercial

============================================================
PER FEATURE MATRIX
============================================================
Email engine/renderer     CODE_READY | send FAIL_CLOSED | OPERATIONAL_PARTIAL | LIVE code
Email preview API         CODE_READY | LIVE
Email staging send        CODE_READY | 423 FAIL_CLOSED | LIVE guard
Invoice/receipt templates CODE_READY | Agent1 SoR evidence required | LIVE templates
White-label persist       YES candidate only | writers FAIL_CLOSED
PoA attribution SQL       YES candidate only | persist FAIL_CLOSED
PoA analytics             honest unavailable | LIVE panel (prior)
Materials Platform/Seller CODE_READY | Prod writers FAIL_CLOSED (prior)
Sales page / checkout     FAIL_CLOSED purchase

============================================================
FAIL-CLOSED (unchanged or new)
============================================================
SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED=false
SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED=false
SALES_PARTNER_BRANDING_WRITES_ACTIVATED=false
SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED=false
AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED=false
MARKETING_MATERIALS_PRODUCTION_*_OWNER_YES=false
Checkout / Stripe gates — Agent 1

============================================================
QA
============================================================
npx tsx lib/sales-partner-commercial-product/email-engine.test.ts — ok
npx tsx lib/sales-partner-commercial-product/commercial-product.test.ts — ok
npx tsx lib/sales-partner-commercial-product/commercial-product.contract.test.ts — ok
Locales updated: en/no/sv/da/pl/uk/es (emailAdmin delivery/category/audience keys)
Preview Vercel checks: both projects PASS before merge

============================================================
YES PACK
============================================================
docs/sales-partner/AGENT_4_V5_YES_PACK.md
No gate flipped. Staging/Production send and SQL apply require separate owner YES.

============================================================
NON-GOALS / PRESERVED
============================================================
#584 not merged
No parallel mailer
No Stripe/checkout invention
No Production materials upload
No protected Website Kompis public chain edits
No false E2E or COMPLETE claim
