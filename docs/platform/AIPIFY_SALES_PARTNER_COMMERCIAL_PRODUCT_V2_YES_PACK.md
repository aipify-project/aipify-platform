# Sales Partner Commercial Product V2 — YES packs (Agent 4)

Not applied. Ordinary UI code may merge without these.

## 1) Branding persistence (Core)

- Tables/RPCs for tenant-scoped white-label branding (logo path, colors, reply-to, terms/privacy)
- Server resolves tenant/program — no client ID trust
- Logo private storage policy (≤2 MiB, allowlisted mime)
- Domain verification before custom From
- Rollback: drop additive RPCs/tables only after backup note

## 2) Catalog price seed / Stripe binding (Agent 1)

- Publish `sales_partner_license_levels` rows for starter/business/professional/enterprise/custom
- Seat caps: 10 / 50 / 100 / 250 / negotiated
- Price hints NOK ex VAT: 499 / 1499 / 2499 / 4999 / contact
- Live checkout gates remain Agent 1 owned

## 3) Email transport send (shared outbox)

- Activate send for Sales Partner system templates after approved recipient + transport
- Idempotency keys per tenant/program/event/entity/recipient/template
- Keep `SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED=false` until YES

## 4) Attribution click persistence

- Optional aggregate click ledger for Product of Aipify
- No PII; fixed destination only
- `AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED` stays false until YES

## 5) Agent handoffs (no silent edits)

| Owner | Dependency |
|-------|------------|
| Agent 1 | Stripe, entitlement, license activation, catalog prices |
| Agent 2 | Kompis Bedrift surfaces — attribution handoff only |
| Agent 3 | announcement_published / message_received fanout — no double send |
