# Commercial Production activation — consolidated YES Package V5

**APPLY_BLOCKED_UNTIL_OWNER_YES — PREPARED_ONLY**

Staging PASS does **not** authorize Production. Order is mandatory.

## 1) Production snapshot read SQL

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql` |
| SHA-256 | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` |
| Project | `qbcqoixhrvhnuwphefvw` |
| Depends on | Foundation `20261128213429` |
| Doc | `docs/platform/AIPIFY_COMMERCIAL_SNAPSHOT_READ_PRODUCTION_YES_PACKAGE_V3.md` |

```
YES PRODUCTION APPLY docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql
SHA-256 57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d
on qbcqoixhrvhnuwphefvw only. No EXECUTE grants. No Staging re-apply. No Stripe.
```

## 2) Production EXECUTE grants (after 1)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql` |
| SHA-256 | `d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e` |
| Grants | `service_role` only |
| Doc | `docs/platform/AIPIFY_COMMERCIAL_RPC_EXECUTE_GRANTS_YES_PACKAGE_V4.md` |

```
YES PRODUCTION APPLY docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql
SHA-256 d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e
on qbcqoixhrvhnuwphefvw only. service_role only. No anon/authenticated. No Stripe.
```

## 3) Later — separate YES (not this package)

- Stripe LIVE secrets (`sk_live_` / live webhook)
- Live Checkout Session creation + purchase CTA
- Percent commission Core activation
- VAT / invoice system of record
- Payout / settlement automation
- License levels + seat caps catalog values
- Commission rates per variant/interval

## Production preflight (read-only today)

- snapshot_fn = 0
- foundation present; end-user EXECUTE = 0
- No Production apply in V5
