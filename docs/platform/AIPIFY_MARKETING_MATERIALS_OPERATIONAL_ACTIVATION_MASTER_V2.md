# Marketing Materials Operational Activation Master V2

## Staging apply attempt (V1 SHA)

| Field | Value |
|---|---|
| Project | Staging `auedugihkduoaikfusqe` |
| Candidate | `marketing_materials_complete_master_v1.sql` |
| SHA-256 | `d6d955219adb5ef8b4d767b66d8ab05dda02526a6da58d702006fa983942a76e` |
| Result | **FAILED** — Postgres `42601` syntax error in `mm_list_categories` (`public._csp_messages_partner_for_auth(auth.uid()).id`) |
| Post state | **Zero objects** left (transaction aborted). No ledger row. No column adds. |
| Production | Untouched (`mm_*` absent) |

## Fixed candidate (requires new YES — not applied)

| Field | Value |
|---|---|
| Candidate | `docs/platform/sql-candidates/marketing_materials_complete_master_v2.sql` |
| SHA-256 | `1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44` |
| Change | Assign partner row to `v_partner` before `.id` check |

Exact next YES:

```text
YES STAGING APPLY docs/platform/sql-candidates/marketing_materials_complete_master_v2.sql
SHA-256 1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44
Staging auedugihkduoaikfusqe ONLY
```

## Executable Storage candidate (not applied)

| Field | Value |
|---|---|
| Candidate | `docs/platform/sql-candidates/marketing_materials_storage_executable_v1.sql` |
| SHA-256 | `32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19` |
| App gate | `MARKETING_MATERIALS_STORAGE_ACTIVATED = false` |

Exact next YES (separate):

```text
YES STORAGE APPLY marketing_materials_storage_executable_v1.sql
SHA-256 32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19
env: Staging|Production (name one)
THEN flip MARKETING_MATERIALS_STORAGE_ACTIVATED=true
```

## Writers

Remain fail-closed in both environments. No flag flip in this job.

## Production merge / deploy

Owner V2 approval does **not** authorize Production merge/deploy. PR #551 stays open for fail-closed code review/CI only until separate Production clarification.
