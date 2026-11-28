# Sales Partner commercial RPC EXECUTE grants — YES Package V4

**APPLY_BLOCKED_UNTIL_OWNER_YES**

Exact owner approval must name this file, the SHA below, and **one** project ref
(Staging or Production). Apply at most once per environment.

## Candidate

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql` |
| SHA-256 | `d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e` |
| Grants | `service_role` ONLY |
| Not granted | `anon`, `authenticated`, `PUBLIC` |
| Stripe / checkout / CTA | **None** |

## Dependencies

- Foundation RPCs present (Staging `20261128201827`, Production `20261128213429`)
- Snapshot RPC present only where already applied (Staging `20261128213534`; Production separate YES)

## Preflight

```sql
select p.proname
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'assert_sales_partner_seller_capacity',
    'activate_sales_partner_seller_seat',
    'get_sales_partner_program_license_snapshot'
  )
order by 1;

select grantee, routine_name, privilege_type
from information_schema.role_routine_grants
where routine_schema = 'public'
  and routine_name in (
    'assert_sales_partner_seller_capacity',
    'activate_sales_partner_seller_seat',
    'get_sales_partner_program_license_snapshot'
  )
  and privilege_type = 'EXECUTE'
order by 1, 2;
-- expect: no anon/authenticated rows before apply
```

## Exact owner YES lines (copy one)

Staging:

```
YES STAGING APPLY docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql
SHA-256 d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e
on auedugihkduoaikfusqe only. service_role only. No anon/authenticated. No Stripe.
```

Production:

```
YES PRODUCTION APPLY docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql
SHA-256 d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e
on qbcqoixhrvhnuwphefvw only. service_role only. No anon/authenticated. No Stripe.
```

## Rollback

```sql
revoke execute on function public.assert_sales_partner_seller_capacity(uuid) from service_role;
revoke execute on function public.activate_sales_partner_seller_seat(uuid, uuid, text) from service_role;
revoke execute on function public.get_sales_partner_program_license_snapshot(uuid) from service_role;
```
