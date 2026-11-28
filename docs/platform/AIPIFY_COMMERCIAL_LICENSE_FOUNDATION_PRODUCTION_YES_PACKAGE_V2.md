# Commercial License Foundation — Production YES Package V2

**STATUS: APPLIED_PRODUCTION (2026-11-28) — DO NOT RE-APPLY**

Owner YES was consumed by the parent Agent 1 apply under
`AIPIFY_COMMERCIAL_REVENUE_INTEGRATION_MASTER_V3`. Ledger version
`20261128213429` on Production `qbcqoixhrvhnuwphefvw`.

## Candidate (bytes frozen)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_commercial_license_foundation_v1.sql` |
| SHA-256 | `2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d` |
| Target | Production Core `qbcqoixhrvhnuwphefvw` (`Aipify Core`) |
| Scope | Additive tables + capacity/activate RPCs only |
| Grants | **None** — `REVOKE ALL` from `public`/`anon`/`authenticated`; EXECUTE omitted |
| Seeds | **None** (0 license/program/membership seed rows) |
| Stripe / checkout / payout | **None** |

## Staging evidence (already applied — do not re-apply)

| Field | Value |
|-------|-------|
| Project | `auedugihkduoaikfusqe` |
| Ledger | `supabase_migrations` version `20261128201827` name `sales_partner_commercial_license_foundation_v1` |
| Postflight | 4 tables present; `assert_sales_partner_seller_capacity` + `activate_sales_partner_seller_seat` security definer; 0 license/program seed rows; CSP partners unchanged |

## Production apply evidence (2026-11-28)

| Field | Value |
|-------|-------|
| Ledger | `20261128213429` |
| Tables | 4 present (`sales_partner_license_levels`, `sales_partner_program_licenses`, `sales_partner_programs`, `sales_partner_program_memberships`) |
| RPCs | `assert_sales_partner_seller_capacity`, `activate_sales_partner_seller_seat` — security definer |
| Seeds | 0 |
| CSP partners | unchanged (2) |
| Grants to anon/authenticated | none |
| Snapshot RPC | **NOT** installed (separate YES) |

## Dependencies

- `gen_random_uuid()` available (pgcrypto / Postgres default)
- Does **not** depend on snapshot read RPC
- Does **not** alter `csp_*` free Partner plane

## Rollback (owner-only; not authorized by this package)

```sql
DROP FUNCTION public.activate_sales_partner_seller_seat(uuid, uuid, text);
DROP FUNCTION public.assert_sales_partner_seller_capacity(uuid);
DROP TABLE public.sales_partner_program_memberships;
DROP TABLE public.sales_partner_programs;
DROP TABLE public.sales_partner_program_licenses;
DROP TABLE public.sales_partner_license_levels;
```

## Exact owner YES line (historical — already consumed)

```
YES PRODUCTION APPLY docs/platform/sql-candidates/sales_partner_commercial_license_foundation_v1.sql
SHA-256 2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d
on qbcqoixhrvhnuwphefvw only. No grants. No seeds. No Stripe. No Staging re-apply.
```
