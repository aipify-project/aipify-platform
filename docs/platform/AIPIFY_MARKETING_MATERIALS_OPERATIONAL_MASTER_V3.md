# Marketing Materials Operational Master V3

## Staging Core apply (owner YES)

| Candidate | SHA-256 | Ledger | Result |
|---|---|---|---|
| `marketing_materials_complete_master_v2.sql` | `1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44` | `20261128224121` / `marketing_materials_complete_master_v2` | **PASS** on `auedugihkduoaikfusqe` |
| `marketing_materials_storage_executable_v1.sql` | `32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19` | `20261128224304` / `marketing_materials_storage_executable_v1` | **PASS** — private bucket `marketing-materials` |

Production `qbcqoixhrvhnuwphefvw`: **untouched** (no mm_* tables, no bucket).

## Gates (env-scoped)

| Flag / helper | Staging (`auedugihkduoaikfusqe`) | Production |
|---|---|---|
| Global `MARKETING_MATERIALS_WRITES_ACTIVATED` | `false` (never global flip) | `false` |
| Global `MARKETING_MATERIALS_STORAGE_ACTIVATED` | `false` | `false` |
| `isMarketingMaterialsWritesActivated()` | **true** when Core URL is Staging | **false** |
| `isMarketingMaterialsStorageActivated()` | **true** when Core URL is Staging | **false** |

Server POSTs enforce the helpers — client flags alone are not trusted.

## Signed URL TTL

`MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS = 120`

## Rollback (Staging)

Do not drop without separate YES. Prefer withdraw materials + leave schema. Storage: retain objects; no client delete policy.

## Production pack (NOT applied)

Requires separate YES for each:

1. Core V2 SQL + SHA above on Production
2. Storage executable + SHA above on Production
3. Flip `MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES` / `…_STORAGE_…` only after Staging E2E PASS
