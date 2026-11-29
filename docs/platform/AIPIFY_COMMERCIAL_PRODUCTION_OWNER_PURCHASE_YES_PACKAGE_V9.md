# Commercial Production — Owner Purchase YES Package V9

**PRODUCTION_READY_FOR_OWNER_PURCHASE_APPROVAL**  
**APPLY_BLOCKED_UNTIL_OWNER_YES — PREPARED_ONLY**  
**Environment:** Production Core `qbcqoixhrvhnuwphefvw` only  
**Hosts:** `app.aipify.ai` (`aipify-platform`) + `aipify.ai` (`aipify-platform-iz5z`)  
**Kompis:** no catalog or price mutation in this pack.

Ordinary merged code is authorized for LIVE after green checks.  
SQL apply, Stripe LIVE objects, and opening checkout require the named YES lines below.

Do **not** copy Staging TEST IDs (`prod_ViTvt…` / `price_1Uh2xc…`) into Production.

---

## Named approval points (sign separately)

| ID | Scope |
|----|-------|
| `YES_PROD_SQL_A_SCHEMA_CHAIN` | Apply foundation → snapshot → grants → presence → app_commerce → levels → admin → activate (table A) |
| `YES_PROD_SQL_B_LIVE_STRIPE_BIND` | Fill LIVE price/product IDs in bind SQL after retrieve `livemode=true`, then apply |
| `YES_PRODUCTION_CHECKOUT_FLAGS` | Production env: `AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=1` on **both** Production projects. Never TEST flags. |
| `YES_AUTHORIZED_CUSTOMER_ORG` | Set `AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID` to the one owner-controlled Production org UUID |
| `YES_FIRST_ORDINARY_APP_PURCHASE` | Owner completes the first real Starter purchase (no agent payment) |

Not in this pack: Design Pack 249 NOK, commercial email send, subscription mutations, Platform product-admin writers.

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

Production postflight (2026-11-29): `sales_partner_license_levels` exists with **0** rows; activate/snapshot RPCs **absent**; `app_commerce_published_offers` **absent**. Item 1 is additive/idempotent.

```
YES_PROD_SQL_A_SCHEMA_CHAIN
Apply items 1–8 in order on qbcqoixhrvhnuwphefvw only.
Exact SHA-256 as table. No Staging re-apply. No live Stripe bind. No payment.
```

---

## B) LIVE Stripe Starter (SEPARATE)

Create Stripe **LIVE** Product + Price (not TEST):

| Field | Value |
|-------|--------|
| Name | Sales Partner Starter |
| Currency | NOK |
| Amount | 49900 (499 NOK/mnd eks. MVA) |
| Interval | month |
| Tax | exclusive |
| Seats | 10 active sellers |
| Offer | `sales_partner_commercial_starter_month_nok` |

Proof: server retrieve `livemode=true` (reject TEST IDs). Then fill placeholders in:

| Path | SHA-256 (placeholder template — fail-closed until IDs filled) |
|------|------|
| `docs/platform/sql-candidates/production_sales_partner_commerce_catalog_live_bind_v1.sql` | `5d8e9693700426318addaa67ca6a6802ffc43ca42c86a4ae0e8215369ff029f5` |

After IDs are filled, re-hash and sign:

```
YES_PROD_SQL_B_LIVE_STRIPE_BIND
price=<LIVE_PRICE_ID> product=<LIVE_PRODUCT_ID>
SHA-256 <filled-file-sha>
on qbcqoixhrvhnuwphefvw only. No TEST ids. No Kompis mutation.
```

---

## C) Open purchase (SEPARATE env YES — both Production projects)

Do **not** set Preview TEST flags on Production.

| Env | Value | When |
|-----|--------|------|
| `AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED` | `1` | After A+B proven |
| `AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID` | one Production org UUID | After A+B proven |
| `STRIPE_SECRET_KEY` | existing `sk_live_…` | already Production |
| `STRIPE_WEBHOOK_SECRET` | existing Production webhook | already Production |
| `AIPIFY_APP_COMMERCE_TEST_CHECKOUT` | **unset** | never on Production |

Code remains fail-closed until these env values exist. Webhook signature stays mandatory. License activation is webhook → `activate_sales_partner_paid_license` only.

---

## D) First owner purchase (owner only)

1. Sign in on `https://app.aipify.ai` (Production customer account; 2FA as configured — no bypass).
2. Buy Sales Partner Starter via ordinary APP.
3. Verify: signed webhook, Stripe invoice/receipt, automatic license (10 seats), no manual grant.
4. Kompis catalog unchanged.

---

## E) Rollback

- Set `AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=0` on both projects first.
- Keep webhook signature required.
- Unpublish Starter offer; do not delete audit rows.
- Never delete sellers.

---

## F) Non-goals of this delivery

- No Production SQL apply until `YES_PROD_SQL_A` / `YES_PROD_SQL_B`
- No Stripe LIVE product creation until `YES_PROD_SQL_B`
- No checkout env open until `YES_PRODUCTION_CHECKOUT_FLAGS` + `YES_AUTHORIZED_CUSTOMER_ORG`
- No agent-performed payment
- No Sandbox keys / TEST prices in Production
- No 2FA / email-confirm bypass
- No Kompis string change
