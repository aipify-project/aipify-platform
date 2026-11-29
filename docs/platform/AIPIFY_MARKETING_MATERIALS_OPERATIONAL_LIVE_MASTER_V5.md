# Marketing Materials Operational LIVE Master V5

## Production Core apply (owner YES — executed)

| Candidate | SHA-256 | Ledger | Project |
|---|---|---|---|
| `marketing_materials_complete_master_v2.sql` | `1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44` | `20261129002137` | `qbcqoixhrvhnuwphefvw` |
| `marketing_materials_storage_executable_v1.sql` | `32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19` | `20261129002438` | `qbcqoixhrvhnuwphefvw` |

### Post-apply proof

- `mm_material_categories` / `mm_material_favorites` present; RLS forced
- anon/authenticated table SELECT false; anon RPC EXECUTE false; authenticated EXECUTE true
- Bucket `marketing-materials` public=false, 25 MiB
- Policies: admin select/insert/update; no authenticated delete
- `csp_sales_materials` count unchanged (0); no test seeds

## Staging

Ledgers `20261128224121` + `20261128224304` — **not reapplied**.

## App gates

| Flag | Value |
|---|---|
| `MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES` | **false** (await Staging E2E PASS) |
| `MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES` | **false** (await Staging E2E PASS) |
| Staging writers/storage via Core URL | still true when bound to `auedugihkduoaikfusqe` |

## Blockers for COMPLETE

1. Staging authenticated E2E session YES (see V4 session pack)
2. Agent 1 documented Production `NEXT_PUBLIC_SUPABASE_URL` verification before Production-triggering merge/deploy
