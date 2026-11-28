# Sales Partner License Snapshot Read — Staging YES Package V2

**STATUS: APPLIED_STAGING_NO_EXECUTE_GRANTS (2026-11-28) — DO NOT RE-APPLY**

Owner YES was consumed by the parent Agent 1 apply under
`AIPIFY_COMMERCIAL_REVENUE_INTEGRATION_MASTER_V3`. Ledger version
`20261128213534` on Staging `auedugihkduoaikfusqe`. EXECUTE grants were
**not** part of this apply.

## Candidate (bytes frozen)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql` |
| SHA-256 | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` |
| Target | Staging Core `auedugihkduoaikfusqe` only |
| RPC | `get_sales_partner_program_license_snapshot(uuid)` |
| Grants | **None in candidate** — `REVOKE ALL`; EXECUTE role matrix is a **separate YES** |
| Depends on | Foundation tables (Staging applied `20261128201827`) |

## Staging apply evidence (2026-11-28)

| Field | Value |
|-------|-------|
| Ledger | `20261128213534` |
| RPC | installed, security definer |
| EXECUTE grants | **0** (anon / authenticated / PUBLIC) |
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

1. **EXECUTE grant role matrix** for snapshot / capacity / activate RPCs
2. **Production snapshot read SQL** — see
   `docs/platform/AIPIFY_COMMERCIAL_SNAPSHOT_READ_PRODUCTION_YES_PACKAGE_V3.md`
