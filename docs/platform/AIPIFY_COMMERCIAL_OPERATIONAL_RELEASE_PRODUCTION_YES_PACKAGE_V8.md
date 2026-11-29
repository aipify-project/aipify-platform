# Commercial Operational Release — Production YES Package V8

**APPLY_BLOCKED_UNTIL_OWNER_YES — PREPARED_ONLY**  
**Environment:** Production Core `qbcqoixhrvhnuwphefvw` only  
**Do not copy Staging Stripe TEST IDs (`prod_ViTvt…` / `price_1Uh2xc…`) into Production.**

Supersedes operational sequencing from V7 pack while retaining the same SHA-pinned SQL candidates.  
Sandbox authenticated payment E2E PASS is a hard prerequisite before first ordinary APP purchase.

---

## Named approval points (sign separately)

| ID | Scope |
|----|-------|
| `YES_PROD_SQL_A_SCHEMA_CHAIN` | Apply foundation → snapshot → grants → presence → app_commerce → levels → admin → activate (table below) |
| `YES_PROD_SQL_B_LIVE_STRIPE_BIND` | Production-only bind SQL with **live** price/product IDs after server retrieve `livemode=true` |
| `YES_PRODUCTION_CHECKOUT_FLAGS` | Production checkout env (never Preview test flags) |
| `YES_SUBSCRIPTION_MUTATIONS` | Enable Stripe/Core upgrade/downgrade/cancel mutations |
| `YES_PLATFORM_PRODUCT_ADMIN_WRITES` | Enable Platform Opprett produkt Core writers |
| `YES_DESIGN_PACK_OWNER_PRICE` | Approve Design Pack amount (249 NOK **not** approved) + Stripe bind |
| `YES_COMMERCIAL_EMAIL_SEND` | Allow commercial system email delivery via Agent 4 transport |
| `YES_FIRST_ORDINARY_APP_PURCHASE` | First owner purchase via ordinary APP after Sandbox E2E PASS |

---

## A) Schema / catalog chain (order mandatory)

| # | Path | SHA-256 |
|---|------|---------|
| 1 | `docs/platform/sql-candidates/sales_partner_commercial_license_foundation_v1.sql` | `2ee4239b4566c04a0c136e9fc3a311ba7c6e7664c392ccd18916d6fb9b2dd30d` |
| 2 | `docs/platform/sql-candidates/sales_partner_license_snapshot_read_v1.sql` | `57269903f43b080ef3156c41fbf354250a2a20ada66d04e638e8ade9aecb0e0d` |
| 3 | `docs/platform/sql-candidates/sales_partner_commercial_rpc_execute_grants_v1.sql` | `d3e26f7e922b63967a2517355ad96fce0d66b12ddd195b2ea179e7a26972e25e` |
| 4 | `docs/platform/sql-candidates/staging_presence_tenant_auth_shim_v1.sql` | `6cbe281fe3abd0c9c7b366d7c1ebf56b16c2331c80fdc09c17cb1895784c7b4c` |
| 5 | `docs/platform/sql-candidates/app_commerce_published_catalog_v1.sql` | `ca8b19f4dc9be0278bfcf49f89ee69ea484f2713265701d044d35b2026cb23e2` |
| 6 | `docs/platform/sql-candidates/staging_sales_partner_license_levels_catalog_v1.sql` | `30ad7f5ac513c649dfa72e6d8a1d125bd29f58275692d9e6766e518a9b52aa8b` |
| 7 | `docs/platform/sql-candidates/staging_sales_partner_license_level_admin_upsert_v1.sql` | `8f3038397b62336cb9dd7d7933cbc08925baee202b1cfec455c289f81f4734a3` |
| 8 | `docs/platform/sql-candidates/staging_sales_partner_activate_paid_license_v1.sql` | `1478f1c935381f6638a1e58a2002336ead5dee4d753f0baf35f928a6729fd35b` |

```
YES_PROD_SQL_A_SCHEMA_CHAIN
Apply items 1–8 in order on qbcqoixhrvhnuwphefvw only.
Exact SHA-256 as table. No Staging re-apply. No live Stripe bind. No payment.
```

Grants: activate/upsert writers = `service_role` only. No anon EXECUTE on writers.

---

## B) LIVE Stripe catalog bind (SEPARATE)

Do **not** apply `staging_sales_partner_commerce_catalog_bind_v1.sql` (embeds TEST prices).

1. Create live Stripe Product + monthly NOK exclusive Prices for starter/business/professional/enterprise.
2. Server retrieve proof: `livemode=true`, amounts 49900/149900/249900/499900, interval month.
3. New Production bind SQL candidate with those IDs + SHA.
4. Sign `YES_PROD_SQL_B_LIVE_STRIPE_BIND` naming IDs + SHA.

Owner catalog (unchanged): starter 10/499 · business 50/1499 · professional 100/2499 · enterprise 250/4999 · custom null/null no auto-checkout.

---

## C) Rollback / containment

- Disable checkout flags first; keep webhook signature mandatory.
- Revoke writer EXECUTE; unpublish offers (no audit delete).
- Never delete sellers on downgrade/cancel.
- Design Pack: no Stripe objects until `YES_DESIGN_PACK_OWNER_PRICE`.

---

## D) First ordinary APP purchase

1. Sandbox authenticated Starter E2E PASS (Preview + Staging).
2. `YES_PROD_SQL_A` + `YES_PROD_SQL_B` + `YES_PRODUCTION_CHECKOUT_FLAGS` verified.
3. Merged code LIVE on `app.aipify.ai` and `aipify.ai`.
4. Owner buys Starter via ordinary APP — automatic license, no special case / manual grant.
5. Upgrade test and email send are separate YES items.

---

## E) Explicit non-goals of this delivery

- No Production SQL apply in V8 agent run  
- No real payment  
- No Staging reapply  
- No Design Pack 249 NOK seed  
- No commercial email send  
