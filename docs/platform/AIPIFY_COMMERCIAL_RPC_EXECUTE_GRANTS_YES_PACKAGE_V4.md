# Sales Partner commercial RPC EXECUTE grants — YES Package V4

**STATUS: STAGING_APPLIED (2026-11-28) · PRODUCTION APPLY_BLOCKED_UNTIL_OWNER_YES**

Staging owner YES was consumed under
`AIPIFY_COMMERCIAL_REVENUE_OPERATIONAL_ACTIVATION_MASTER_V5`.
Ledger `20261128224952` on Staging `auedugihkduoaikfusqe`.

## Candidate (bytes frozen)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql` |
| SHA-256 | `d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e` |
| Grants | `service_role` ONLY |
| Not granted | `anon`, `authenticated`, `PUBLIC` |
| Stripe / checkout / CTA | **None** |

## Staging apply evidence

| Field | Value |
|-------|-------|
| Ledger | `20261128224952` |
| EXECUTE | service_role on capacity / activate / snapshot |
| anon/authenticated/PUBLIC EXECUTE | 0 |
| Snapshot smoke | `tenant_required` on null tenant |

## Exact owner YES line — Production (copy; not yet consumed)

```
YES PRODUCTION APPLY docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql
SHA-256 d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e
on qbcqoixhrvhnuwphefvw only. service_role only. No anon/authenticated. No Stripe.
```

Apply **after** Production snapshot SQL (snapshot RPC must exist for the snapshot GRANT branch).

## Rollback

```sql
revoke execute on function public.assert_sales_partner_seller_capacity(uuid) from service_role;
revoke execute on function public.activate_sales_partner_seller_seat(uuid, uuid, text) from service_role;
revoke execute on function public.get_sales_partner_program_license_snapshot(uuid) from service_role;
```
