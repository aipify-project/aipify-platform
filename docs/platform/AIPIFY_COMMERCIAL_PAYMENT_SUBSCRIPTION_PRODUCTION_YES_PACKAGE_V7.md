# Commercial Payment & Subscription — Production YES Package V7

**APPLY_BLOCKED_UNTIL_OWNER_YES — PREPARED_ONLY**  
**Environment:** Production Core `qbcqoixhrvhnuwphefvw` only  
**Do not copy Staging Stripe TEST price IDs into Production.**

Staging Sandbox PASS does **not** authorize Production apply, live Stripe, or real payment.

---

## A) Schema / foundation chain (order mandatory)

| # | Path | SHA-256 | Notes |
|---|------|---------|-------|
| 1 | `docs/platform/sql-candidates/sales_partner_commercial_license_foundation_v1.sql` | `2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d` | Prerequisite if missing |
| 2 | `docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql` | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` | Read snapshot RPC |
| 3 | `docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql` | `d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e` | service_role EXECUTE only |
| 4 | `docs/platform/sql-candidates/staging_presence_tenant_auth_shim_v1.sql` | `6cbe281fe3abd0c9c7b366d7c1ebf56b16c2331c80fdc09c17cb1895784c7b4c` | Only if Production lacks presence shim |
| 5 | `docs/platform/sql-candidates/app_commerce_published_catalog_v1.sql` | `ca8b19f4dc9be0278bfcf49f89ee69ea484f2713265701d044d35b2026cb23e2` | app_commerce tables + catalog RPC |
| 6 | `docs/platform/sql-candidates/staging_sales_partner_license_levels_catalog_v1.sql` | `30ad7f5ac513c649dfa72e6d8a1d125bd29f58275692d9e6766e518a9b52aa8b` | 5 levels (starter…custom) |
| 7 | `docs/platform/sql-candidates/staging_sales_partner_license_level_admin_upsert_v1.sql` | `8f3038397b62336cb9dd7d7933cbc08925baee202b1cfec455c289f81f4734a3` | Admin upsert/list |
| 8 | `docs/platform/sql-candidates/staging_sales_partner_activate_paid_license_v1.sql` | `1478f1c935381f6638a1e58a2002336ead5dee4d753f0baf35f928a6729fd35b` | activate-from-payment |

Exact YES line template:

```
YES PRODUCTION APPLY <path>
SHA-256 <sha>
on qbcqoixhrvhnuwphefvw only.
No Staging re-apply. No live payment. No sk_test bind.
```

---

## B) Catalog + LIVE Stripe bind (SEPARATE YES — after A)

Do **not** apply `staging_sales_partner_commerce_catalog_bind_v1.sql` as-is to Production: it embeds TEST `price_1Uh2xc…` / `prod_ViTvt…`.

Required before bind:

1. Create Stripe **live** Product + Prices for each auto-checkout level (NOK, month, tax exclusive).
2. Server retrieve proof: `livemode=true`, currency NOK, unit amounts matching owner catalog, interval month.
3. New Production-only SQL candidate (or parameterized bind) with **live** price/product IDs.
4. Owner YES naming those exact IDs + SHA.

Owner catalog (unchanged):

| Level | Seats | NOK/mo ex VAT | Auto-checkout |
|-------|------:|-------------:|:-------------:|
| starter | 10 | 499 | yes |
| business | 50 | 1499 | yes |
| professional | 100 | 2499 | yes |
| enterprise | 250 | 4999 | yes |
| custom | null | null | **no** |

---

## C) Open commercial YES items (fail-closed until signed)

| ID | Summary |
|----|---------|
| `YES_PRODUCTION_LIVE_STRIPE_PRICES` | Bind Production Core to live Stripe price/product IDs |
| `YES_DOWNGRADE_WHILE_OVER_CAPACITY` | Allow period-end downgrade when sellers exceed target cap |
| `YES_IMMEDIATE_CANCEL_REVOKE` | Immediate access revoke on cancel (default: period-end) |
| `YES_ANNUAL_BILLING` | Annual billing interval |
| `YES_PRODUCTION_CHECKOUT_FLAGS` | Production checkout enablement (never reuse Preview test flags) |
| `YES_FIRST_ORDINARY_APP_PURCHASE` | First owner-steered ordinary purchase after Sandbox PASS |

---

## D) Rollback / containment

- Revoke EXECUTE on activate/upsert writers if mis-applied.
- Unpublish offers (`publication_status` / purchasable=false) — do not delete audit rows.
- Keep Stripe webhook signature mandatory; disable live checkout flags first.
- Never delete seller memberships on downgrade/cancel.

---

## E) First ordinary APP purchase plan (after Sandbox E2E PASS + Production YES)

1. Production SQL A applied + live bind B proven.
2. Production hosts `app.aipify.ai` / `aipify.ai` on merged SHA.
3. Owner logs in as authorized customer tenant (existing account).
4. Purchase Starter via APP → signed webhook → automatic license (10 seats).
5. Verify invoice/receipt, panel access, capacity, audit — **no manual license**.
6. Upgrade test as separate activation step.

---

## F) Explicit non-goals of this package

- No Production SQL apply in V7 delivery itself  
- No real payment  
- No Staging reapply  
- No manual license activation  
- No customer-specific names/codes  
