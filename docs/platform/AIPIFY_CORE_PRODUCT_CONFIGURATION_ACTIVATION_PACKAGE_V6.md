# AIPIFY Core Product Configuration — Combined Activation Package V6

**Status:** APPROVAL_READY packets · **no apply in Master V6**  
**Projects:** Staging `auedugihkduoaikfusqe` · Production `qbcqoixhrvhnuwphefvw`

Do **not** treat a shortened SHA as approval. Use full SHA-256 below.

---

## 1. Appearance schema (Staging apply YES)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_settings_v1.sql` |
| Full SHA-256 | `6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696` |
| Effects | table + get/upsert RPCs · grants **revoked** |
| Local assertions | `docs/platform/sql-candidates/_local_validate_website_kompis_appearance_settings_v1_assertions.sql` |
| Preflight | Confirm `get_app_organization_context()` exists; disposable local load; no Production |
| Rollback | DROP upsert · DROP get · DROP TABLE |
| Risk | Low if grants stay revoked; medium if applied with unintended grants |

## 2. Appearance grants + APP writer (Staging activation YES — separate)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/website_kompis_appearance_settings_grants_v1.sql` |
| Full SHA-256 | `e9670e813b5040cec48b5c1402cbf3a97da96d52a875eeeca2c115d757d8c934` |
| Depends on | §1 applied |
| APP gate | Flip `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE` only after this YES (separate code change) |
| Rollback | REVOKE EXECUTE from authenticated |

## 3. Appearance Production (separate YES ×2)

1. Production apply §1 (full SHA)  
2. Production apply §2 + APP writer gate YES  

## 4. Presence heartbeat (Agent 4 SQL · Agent 2 mount)

| | |
| --- | --- |
| SQL | `docs/platform/sql-candidates/platform_admin_global_live_status_presence_snapshot_v1.sql` |
| Full SHA-256 | `11d5e9b3159f3fc894ddf5ccffd27002229e697501b3bc427760c7a022e58a79` |
| API | `POST /api/live-presence/heartbeat` (exists; fail-closed if RPC missing) |
| APP mount gate | `APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE=false` until exact YES |
| Owner | Agent 4 Core · Agent 2 APP mount only after coordinated YES |

## 5. Site provision

| | |
| --- | --- |
| Gate | `WEBSITE_KOMPIS_SITE_PROVISION_LIVE=false` |
| Agent 1 | Authoritative entitlement after verified payment |
| This job | No real resources · no Production provision |

## 6. Product Center media upload

| | |
| --- | --- |
| Storage SQL | `docs/platform/sql-candidates/csp_product_media_storage_executable_v1.sql` |
| Full SHA-256 | `dc98319411c23760f5e4d382957490c59a5a5d4b29f708586ab7623751412a07` |
| Gate | `PRODUCT_MEDIA_UPLOAD_ACTIVATION` · Production always closed in code |
| Staging E2E | Requires authorized Admin + isolated env — **BLOCKED** without session |

## 7. Stripe / checkout (Agent 1)

`purchaseCtaAllowed=false` · no Stripe/secrets/payments from Agent 2.

---

## Exact Staging YES text (copy)

> Staging YES: apply `website_kompis_appearance_settings_v1.sql` SHA256 `6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696` to project `auedugihkduoaikfusqe` only. No grants. No Production.

> Staging YES (activation): apply `website_kompis_appearance_settings_grants_v1.sql` SHA256 `e9670e813b5040cec48b5c1402cbf3a97da96d52a875eeeca2c115d757d8c934` then authorize APP writer gate flip on Staging only.

---

## Already installed (do not re-apply blindly)

- Product locale/media foundation + storage executable (prior phases) — verify remote before any media YES  
- #525/#530 price/commission contracts preserved  
- #531 content/media read paths LIVE; Production upload closed  
- #538/#540 operational journeys LIVE on APP  

## Staging applied (Master V7 — 2026-11-28)

| Candidate | Staging ledger | Project |
| --- | --- | --- |
| Appearance schema SHA `6a95f4dc…` | `20261128222557_website_kompis_appearance_settings_v1` | `auedugihkduoaikfusqe` |
| Appearance grants SHA `e9670e81…` | `20261128222606_website_kompis_appearance_settings_grants_v1` | `auedugihkduoaikfusqe` |

Production (`qbcqoixhrvhnuwphefvw`) still has **no** appearance table/RPCs. APP writer uses Staging-only env gate — never a global true.
