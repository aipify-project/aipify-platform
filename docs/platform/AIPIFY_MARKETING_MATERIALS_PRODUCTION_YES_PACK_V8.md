# Marketing Materials — Production YES pack V8

**Do not apply** until each line is named with an exact owner YES.

This pack refreshes the remaining Production activation gates. It does
**not** reapply Staging or Production marketing ledgers, and it does
**not** flip Production writer, storage, or public-embed flags.

Readonly census 20.12.2026:

- Production `qbcqoixhrvhnuwphefvw`: `csp_sales_materials` present,
  `mm_list_favorites` present, `csp_list_sales_materials(p_include_unpublished, p_product_key)` present,
  `mm_materials` absent, questions 65
- Staging `auedugihkduoaikfusqe`: same marketing readers present, questions 80
- Production writer/storage flags remain false
- Public embed remains closed

Do not reapply marketing ledgers `20261129002137` / `20261129002438`.
Do not reapply Core V2 or storage SQL if those objects are already present.

## Remaining owner YES items

1. Production writers/storage flags, only if Core and storage objects are
   already verified on Production:

```text
YES PRODUCTION WRITERS/STORAGE FLAGS
Flip MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES=true
and/or MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES=true
in lib/marketing-materials/activation-gates.ts
Depends: Production Core+Storage already present; Staging E2E preferred
```

2. Public embed remains a separate YES. Until then seller HTML image embed
   stays disabled. Personal sales link copy and private signed download
   remain the available seller actions.

```text
YES MARKETING MATERIALS PUBLIC EMBED V7
Scope: published + embed-approved banner assets only
Delivery: stable HTTPS public URL on owned Aipify host (or approved CDN)
Binding: program + tenant + material + locale + format
Revoke: withdraw / un-approve embed invalidates URL; cache invalidation required
Rate limit: required
Forbidden: public marketing-materials bucket open list; service_role in client;
           javascript/data URLs; long-lived signed private URLs as img src
SQL/grants: separate additive migration only after this YES
```

## Unchanged candidate SHAs if a missing object later requires apply

| Step | Path | SHA-256 | Project |
|---|---|---|---|
| Core | `docs/platform/sql-candidates/marketing_materials_complete_master_v2.sql` | `1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44` | Production `qbcqoixhrvhnuwphefvw` |
| Storage | `docs/platform/sql-candidates/marketing_materials_storage_executable_v1.sql` | `32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19` | Production `qbcqoixhrvhnuwphefvw` |

Apply those candidates only if a later readonly census proves the objects
are absent. Current census shows the seller marketing readers already
present. Do not apply them blindly.

## Security proof expected before any flag flip

- `mm_*` tables RLS forced; anon/authenticated direct SELECT false
- anon EXECUTE false on mm_* RPCs
- Bucket `marketing-materials` public=false
- Production gates remain fail-closed until flag YES
- No Production test writes, real mail, or payments
