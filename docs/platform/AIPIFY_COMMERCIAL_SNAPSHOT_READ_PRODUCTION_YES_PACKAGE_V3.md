# Sales Partner License Snapshot Read — Production YES Package V3

**APPLY_BLOCKED_UNTIL_OWNER_YES**

Exact owner approval text must name this file, the SHA below, and project
`qbcqoixhrvhnuwphefvw`. This is a **new** V3 package — Staging snapshot is
already applied; Production is not.

## Candidate (bytes frozen — same file as Staging)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql` |
| SHA-256 | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` |
| Target | Production Core `qbcqoixhrvhnuwphefvw` only |
| RPC | `get_sales_partner_program_license_snapshot(uuid)` |
| Grants | **None in candidate** — `REVOKE ALL`; EXECUTE role matrix is a **separate YES** |
| Depends on | Production foundation (applied `20261128213429`) |

## Staging evidence (already applied — do not re-apply)

| Field | Value |
|-------|-------|
| Project | `auedugihkduoaikfusqe` |
| Ledger | `20261128213534` |
| Postflight | RPC security definer; 0 EXECUTE grants |

## Production preflight (read-only)

```sql
select to_regclass('public.sales_partner_programs') as programs;
-- expect: sales_partner_programs (foundation already applied)
select count(*)::int as snapshot_fn
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'get_sales_partner_program_license_snapshot';
-- expect: 0 before apply
```

Verified 2026-11-28: Production `snapshot_fn = 0`.

## Postflight

1. RPC exists, security definer
2. No EXECUTE for `anon`/`authenticated` until separate grant YES
3. No seed data
4. Foundation tables unchanged; CSP partner count unchanged

## Exact owner YES line (copy)

```
YES PRODUCTION APPLY docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql
SHA-256 57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d
on qbcqoixhrvhnuwphefvw only. No EXECUTE grants. No Staging re-apply. No Stripe.
```

## Separate follow-up YES (not this package)

EXECUTE grant role matrix for snapshot/capacity/activate RPCs.
