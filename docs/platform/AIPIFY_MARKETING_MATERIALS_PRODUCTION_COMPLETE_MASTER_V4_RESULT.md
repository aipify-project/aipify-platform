AIPIFY_MARKETING_MATERIALS_PRODUCTION_COMPLETE_MASTER_V4 — RESULT
Agent 4 | aipify-project/aipify-platform
Date: 2026-11-29
RESULT: /Users/veltrix/Downloads/RESULT_MARKETING_MATERIALS_V4.text

============================================================
GATES (overall)
============================================================
CODE_READY: PASS (Admin/Seller wiring + Staging-scoped gates + YES packs)
INTEGRATION_READY: PASS Staging Core+Storage (verified live, not assumed)
LIVE: PARTIAL
  - Code: #551 MERGED (79386917…) on main
  - Follow-up #559: OPEN — Vercel deploy QUEUED on HEAD d5dd652d9 (not merged yet)
  - Production Core writers/storage: FAIL-CLOSED (no Production SQL)
E2E_VERIFIED: BLOCKED — no authorized Admin/seller Staging session
COMPLETE: NO

Per function:
  Platform Admin materials UI/API: CODE_READY PASS | INTEGRATION Staging PASS | LIVE code PARTIAL (#559) | E2E BLOCKED
  Seller materials UI/API: CODE_READY PASS | INTEGRATION Staging PASS | LIVE code PARTIAL (#559) | E2E BLOCKED
  Staging Core mm_* + bucket: INTEGRATION_READY PASS | LIVE on Staging Core YES
  Production Core mm_* + bucket: NOT LIVE (absent) | YES pack prepared
  Enterprise licensed programs: FAIL-CLOSED (Agent 1 contract)

============================================================
BASELINE VERIFICATION
============================================================
#551 on main: YES (793869179809acea823b8591cb6e274cea932d0a ancestor of origin/main)
V3 RESULT reviewed; Staging re-verified (not assumed from INTEGRATION_READY alone)
SHA candidates unchanged:
  V2 Core 1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44
  Storage exec 32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19
V1 not reapplied.

============================================================
A — CORE / STORAGE / GATES
============================================================
Staging auedugihkduoaikfusqe (verified now):
  Ledger 20261128224121 marketing_materials_complete_master_v2
  Ledger 20261128224304 marketing_materials_storage_executable_v1
  Tables: mm_material_categories, mm_material_favorites
  RPCs: mm_admin_overview_counts, mm_list_favorites (present)
  Bucket marketing-materials public=false file_size_limit=26214400
  Policies: admin_select, admin_insert, admin_update (no delete)
  anon/authenticated direct table SELECT: false
  NOT reapplied

Production qbcqoixhrvhnuwphefvw (read-only preflight):
  mm_* absent, mm_admin false, marketing-materials bucket absent
  No Production SQL / storage / writer activation in this job

Gates:
  Global WRITES/STORAGE constants = false
  Staging Core URL → writers+storage true
  Production Core URL → both false
  Server routes enforce helpers

============================================================
B/C — ADMIN + SELLER (code)
============================================================
Platform /platform/sellers/materials:
  Tabs, Core overview counts, draft upsert, publish/withdraw,
  categories API, storage signed-upload intent
Seller /app/sales-partner/materials:
  Published-only, favorites, product/language/format filters,
  personal CSP sales link (buildCspPublicLinkPath),
  signed download TTL 120s; private paths never raw img src;
  email copy/use-template only (no send)
Withdraw: seller list excludes; new signed download fails path match;
  residual TTL up to 120s documented

============================================================
D — ENTERPRISE REUSE
============================================================
program-adapter: enterprise fail-closed
  reason enterprise_program_contract_not_ready until Agent 1 YES
No parallel tenant model / no new SQL

============================================================
E — DESIGN / i18n
============================================================
Mock design tabs/cards retained; APP shell 1560px
Locales en/no/sv/da/pl/uk/es via platform.marketingMaterials
Kompis NO/SV/DA, Buddy elsewhere via catalog helper
No mock Production prices

============================================================
F — QA
============================================================
Local PASS:
  activation-gates / routes.contract / classify / storage-path / sql-candidate
#559 prior feature HEAD 9e0525f3e: Vercel checks PASS
Current HEAD d5dd652d9: Vercel Preview Comments PASS; platform deploys QUEUED
  (dpl_FR5kZBnB…, dpl_DEyaC5o8… stuck QUEUED — merge deferred until READY)
Authenticated Staging E2E: BLOCKED
Session YES pack:
  docs/platform/AIPIFY_MARKETING_MATERIALS_STAGING_E2E_SESSION_YES_PACK_V4.md

============================================================
G — PRESENCE / AGENTS
============================================================
Presence V4: not activated (parked)
No GA4 / heartbeat changes
No public-chain / payment / product-media writer changes

============================================================
H — DELIVERY
============================================================
PR #559: https://github.com/aipify-project/aipify-platform/pull/559
HEAD: d5dd652d99f0531f5094049fcdc8c15aeb4fcce6
Branch rebased onto origin/main; force-with-lease pushed
Merge: WAITING on Vercel READY (MERGEABLE=true, mergeStateStatus=UNSTABLE while queued)
Production gates remain closed

Production YES pack (NOT applied):
  docs/platform/AIPIFY_MARKETING_MATERIALS_PRODUCTION_YES_PACK_V4.md

Exact Production YESes:
```text
YES PRODUCTION APPLY marketing_materials_complete_master_v2.sql
SHA-256 1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44
Production qbcqoixhrvhnuwphefvw ONLY
```
```text
YES PRODUCTION STORAGE APPLY marketing_materials_storage_executable_v1.sql
SHA-256 32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19
Production qbcqoixhrvhnuwphefvw ONLY
```
```text
YES PRODUCTION WRITERS/STORAGE FLAGS
MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES=true
and/or MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES=true
```
```text
YES STAGING E2E SESSION marketing-materials
(see Staging E2E session YES pack)
```

============================================================
OWNER QA RECIPE (after session YES)
============================================================
1) Admin draft → publish
2) Seller sees published; favorite; copy personal link; signed download
3) Withdraw → seller denied; new signed URL denied
4) Anon / non-seller / cross-program denied
