# Sales Partner Commercial Product V3 — YES packs (Agent 4)

**APPLY_BLOCKED_UNTIL_OWNER_YES** — ordinary APP code may merge without applying these.

## 1) Branding Core writer (additive)

| Field | Value |
|-------|-------|
| Path | `docs/platform/sql-candidates/sales_partner_program_branding_v1.sql` |
| SHA256 | `b86bfcee2c4441cb38fb8aff488ef753ccf61e57137939f8c43a09f7915d32fe` |
| Target | Staging first, then separate Production YES |
| Effects | Table `sales_partner_program_branding` + get/upsert stubs raising `sales_partner_branding_not_activated` until full grant wiring YES |
| Grants/RLS | revoke all from public/anon/authenticated; security definer only |
| Dependencies | Organization membership helpers; `program_key` text (no hard FK to missing program SoR) |
| Rollback | Drop upsert/get functions + table (no seed data) |
| Preflight | Confirm table/functions absent; confirm no SVG logo policy |
| Test plan | Auth/IDOR deny; validation rejects SVG; PATCH returns 423 until activated; no cross-tenant read |
| Flag | `SALES_PARTNER_BRANDING_WRITES_ACTIVATED=false` until YES |

## 2) Catalog price seed / Stripe binding (Agent 1)

Unchanged from V2 — Agent 1 owns publish + checkout gates.

- Seats: 10 / 50 / 100 / 250 / negotiated
- NOK ex VAT hints: 499 / 1499 / 2499 / 4999 / contact

## 3) Email transport send

Unchanged — `SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED=false` until approved recipient + transport YES.

## 4) Attribution click persistence

Unchanged — `AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED=false` until aggregate ledger YES.

## 5) Agent handoffs

| Owner | Dependency |
|-------|------------|
| Agent 1 | Stripe, entitlement, license activation, catalog prices |
| Agent 2 | Kompis Bedrift attribution surfaces |
| Agent 3 | announcement / message fanout — no double send |
| Agent 4 | Sales page, branding UI/API fail-closed, email preview, coverage map |
