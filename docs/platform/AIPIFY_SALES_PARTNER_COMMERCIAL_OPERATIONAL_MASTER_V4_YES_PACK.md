# Sales Partner Commercial Operational Master V4 — YES packs (Agent 4)

**APPLY_BLOCKED_UNTIL_OWNER_YES** — ordinary APP/Platform presentation code may merge without applying these.

## 1) Branding Core writer (carry from V3)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_program_branding_v1.sql` |
| SHA256 | `b86bfcee2c4441cb38fb8aff488ef753ccf61e57137939f8c43a09f7915d32fe` |
| Flag | `SALES_PARTNER_BRANDING_WRITES_ACTIVATED=false` until YES |

## 2) Catalog / Stripe / entitlement (Agent 1)

- Publish license levels + prices; open checkout gates
- Seat matrix: 10 / 50 / 100 / 250 / negotiated
- NOK ex VAT hints: 499 / 1499 / 2499 / 4999 / contact
- Tenant product writers: `SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED=false` until Agent 1 YES

## 3) Email transport send

`SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED=false` until approved recipient + transport YES.

## 4) Attribution click persistence + Platform Analytics metrics

`AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED=false` until aggregate ledger YES.  
`/platform/analytics/product-of-aipify` stays honest unavailable (null metrics, not zeros).

## 5) Marketing materials Production writers/storage

Staging may already be YES-gated; Production remains fail-closed (`MARKETING_MATERIALS_PRODUCTION_*_OWNER_YES=false`). Embed public URLs require separate embed YES.

## 6) Agent handoffs

| Owner | Dependency |
|-------|------------|
| Agent 1 | Stripe, catalog prices, entitlement, tenant product writers |
| Agent 2 | Bedrift attribution surfaces |
| Agent 3 | Seller messages / announcement fanout — do not regress #585 |
| Agent 4 | Sales page, branding UI, emails preview, product admin UX, materials UI, Product of Aipify coverage |

## Do not

- Merge superseded PR #584 without rebase (Agent 3 regression risk)
- Flip activation flags in ordinary merge
- Claim COMPLETE without licensed E2E
