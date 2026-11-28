AIPIFY_MARKETING_MATERIALS_COMPLETE_MASTER_V1 — RESULT
Agent 4 | aipify-project/aipify-platform
Branch: feat/marketing-materials-complete-master-v1
Worktree: /Users/veltrix/Development/aipify-marketing-materials-complete-master-v1
Base: origin/main (post Presence V4)

============================================================
PRESENCE V4 — PARKED (external YES only)
============================================================
CODE_READY PASS · LIVE PARTIAL · E2E BLOCKED · COMPLETE NO
Remaining YES:
  1) Production writer activation (Agent 1 APP + Agent 2 SALE) then PLATFORM_LIVE_PRESENCE_WRITERS_ACTIVATED=true
  2) GA4 Data API (Agent 3)
  3) Authorized Admin E2E session for status bar
Production presence SQL already applied (ledger 20261128211100, SHA 11d5e9…).

============================================================
MARKETING MATERIALS MASTER V1 — GATES
============================================================
CODE_READY: PASS (implementation + tests; PR pending merge/deploy)
INTEGRATION_READY: PARTIAL (reads existing CSP materials; additive SQL/storage not applied)
LIVE: NO (writers/storage fail-closed; no SQL apply in this job)
E2E_VERIFIED: BLOCKED (no authorized Admin/seller Staging session; no Production test writes)
COMPLETE: NO

============================================================
IMPLEMENTED vs REUSE
============================================================
REUSED:
  - Core csp_sales_materials + csp_list/upsert/publish/withdraw
  - GET /api/platform/sellers/materials
  - GET /api/certified-sales-partner/materials (seller published-only)
  - Platform sellers hub shell + APP route /app/sales-partner/materials
  - Product catalog keys/titles (Kompis NO/SV/DA, Buddy elsewhere)
  - Product Center private-bucket pattern (documented, not activated)

NEW:
  - lib/marketing-materials/* (types, classify, parse, program adapter, storage contract, labels, i18n)
  - PlatformMarketingMaterialsCenter (Oversikt|Bannere|Lenker|Filer|E-post|Kategorier|Innstillinger)
  - SellerMarketingMaterialsCenter (Oversikt|Bannere|Lenker|Filer|E-postmaler|Favoritter + help cards)
  - SQL candidate marketing_materials_complete_master_v1.sql (categories, favorites, overview RPCs, additive columns)
  - Storage candidate marketing_materials_storage_v1.sql (PREPARED_ONLY, no bucket create)
  - i18n platform.marketingMaterials for en/no/sv/da/pl/uk/es
  - Fail-closed gates: WRITES / STORAGE / ENTERPRISE_PROGRAMS = false

NOT DONE (require YES / other agents):
  - SQL apply Staging/Production
  - Storage bucket create + signed upload
  - Flip writers gate
  - Enterprise licensed multi-tenant program (Agent 1)
  - Auto email send (explicitly out of scope)
  - Authorized E2E journey

============================================================
SQL SHA / DEPENDENCIES
============================================================
marketing_materials_complete_master_v1.sql
  SHA-256 d6d955219adb5ef8b4d767b66d8ab05dda02526a6da58d702006fa983942a76e
  Depends: csp_sales_materials, csp_partner_profiles, is_platform_admin,
           _csp_messages_partner_for_auth, _csp_messages_portal_status_ok

marketing_materials_storage_v1.sql
  SHA-256 043d53b8a15d71c3d7f7296783ec19539677ab136feab9ad50e0eac74a0ed50c
  No executable DDL; follow-up YES required for bucket

============================================================
ROUTES (owner QA)
============================================================
Platform: /platform/sellers/materials
Seller:   /app/sales-partner/materials
Legacy alias remains: /partners/marketing/assets?section=library (untouched host; APP route is canonical)

============================================================
TESTS
============================================================
PASS: lib/marketing-materials/classify.test.ts
PASS: lib/marketing-materials/sql-candidate.contract.test.ts
PASS: lib/marketing-materials/routes.contract.test.ts
PASS: lib/certified-sales-partner/messages-materials-app-contract.test.ts
E2E: BLOCKED

Owner E2E recipe (when session exists):
  1) Platform Admin → /platform/sellers/materials → tabs + empty/real counts (no demo invent)
  2) After YES writers+SQL: draft → publish
  3) Seller → /app/sales-partner/materials → see published only; copy/download
  4) Withdraw → seller loses access
  5) Anon / non-seller APP user denied; IDOR on material ids denied

============================================================
REMAINING YES
============================================================
YES APPLY marketing_materials_complete_master_v1.sql (Staging then Production)
YES STORAGE marketing_materials_storage_v1 (+ flip MARKETING_MATERIALS_STORAGE_ACTIVATED)
YES WRITERS (flip MARKETING_MATERIALS_WRITES_ACTIVATED)
Agent 1 enterprise program contract before licensed company programs

Docs: docs/platform/AIPIFY_MARKETING_MATERIALS_COMPLETE_MASTER_V1.md
Docs result twin: docs/platform/AIPIFY_MARKETING_MATERIALS_COMPLETE_MASTER_V1_RESULT.md
