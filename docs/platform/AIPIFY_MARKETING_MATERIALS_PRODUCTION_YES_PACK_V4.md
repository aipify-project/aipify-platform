# Marketing Materials — Production YES pack V4

**Do not apply** until each line is named with an exact owner YES.

## Order

1. Core schema  
2. Storage executable  
3. Production writer/storage owner flags (app)  
4. Authenticated E2E on Production (or Staging-proven + Production smoke)

## Candidates (unchanged SHAs)

| Step | Path | SHA-256 | Project |
|---|---|---|---|
| 1 | `docs/platform/sql-candidates/marketing_materials_complete_master_v2.sql` | `1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44` | Production `qbcqoixhrvhnuwphefvw` |
| 2 | `docs/platform/sql-candidates/marketing_materials_storage_executable_v1.sql` | `32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19` | Production `qbcqoixhrvhnuwphefvw` |

## Exact YES text

```text
YES PRODUCTION APPLY marketing_materials_complete_master_v2.sql
SHA-256 1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44
Production qbcqoixhrvhnuwphefvw ONLY
Depends: Staging ledgers 20261128224121 + 20261128224304 verified
```

```text
YES PRODUCTION STORAGE APPLY marketing_materials_storage_executable_v1.sql
SHA-256 32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19
Production qbcqoixhrvhnuwphefvw ONLY
Depends: Core V2 applied on Production
```

```text
YES PRODUCTION WRITERS/STORAGE FLAGS
Flip MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES=true
and/or MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES=true
in lib/marketing-materials/activation-gates.ts
Depends: Production Core+Storage applied; Staging E2E preferred
```

## Dependencies

- `csp_sales_materials`, `csp_partner_profiles`, `is_platform_admin`,
  `_csp_messages_partner_for_auth`, `_csp_messages_portal_status_ok`
- Staging already applied (do not reapply Staging)

## Rollback

- Prefer withdraw materials + leave schema/history
- Do not DROP without separate YES
- Storage: no client delete policy; objects retained
- App: set Production owner YES flags back to `false`

## Security proof expected post-apply

- `mm_*` tables RLS forced; anon/authenticated direct SELECT false
- anon EXECUTE false on mm_* RPCs
- Bucket `marketing-materials` public=false
- Policies: admin select/insert/update only; no authenticated delete
- Production gates: only after flag YES; Staging remains independently gated by Core URL
