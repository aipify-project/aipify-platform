# Sales Partner License Snapshot Read — Staging YES Package V2

**STATUS: APPLIED_STAGING_EXECUTE_SERVICE_ROLE_20261128224952 — DO NOT RE-APPLY SNAPSHOT SQL**

Owner YES for the snapshot RPC was consumed under
`AIPIFY_COMMERCIAL_REVENUE_INTEGRATION_MASTER_V3` (ledger `20261128213534`).
EXECUTE for `service_role` was applied later under
`AIPIFY_COMMERCIAL_REVENUE_OPERATIONAL_ACTIVATION_MASTER_V5` (grants ledger
`20261128224952`). Do not re-apply this snapshot SQL file.

## Candidate (bytes frozen)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql` |
| SHA-256 | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` |
| Target | Staging Core `auedugihkduoaikfusqe` only |
| RPC | `get_sales_partner_program_license_snapshot(uuid)` |
| Grants | Candidate itself has no EXECUTE; `service_role` granted via separate grants SQL V5 |
| Depends on | Foundation tables (Staging applied `20261128201827`) |

## Staging apply evidence (2026-11-28)

| Field | Value |
|-------|-------|
| Ledger | `20261128213534` |
| RPC | installed, security definer |
| EXECUTE grants | anon/authenticated/PUBLIC **0**; `service_role` granted V5 (`20261128224952`) |
| Seeds | none |
| Foundation tables | unchanged |
| CSP partners | unchanged (10 on Staging) |
| Production snapshot | **NOT** applied (separate YES) |

## Exact owner YES line (historical — already consumed)

```
YES STAGING APPLY docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql
SHA-256 57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d
on auedugihkduoaikfusqe only. No EXECUTE grants. No Production. No Stripe.
```

## Separate follow-up YES (not this package)

1. **Production EXECUTE grants** — same grants SQL SHA (Staging already applied)
2. **Production snapshot read SQL** — see
   `docs/platform/AIPIFY_COMMERCIAL_SNAPSHOT_READ_PRODUCTION_YES_PACKAGE_V3.md`
