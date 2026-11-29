# Agent 4 — V5 YES pack (fail-closed until owner activates)

Superseded for sequencing by `docs/sales-partner/AGENT_4_V6_YES_PACK.md` — SHA values unchanged. No gates flipped in V5 or V6.

Consolidated activation checklist for Sales Partner white-label, email, attribution, and marketing materials.
**No gate in this pack is LIVE.** Production writers/send/analytics remain closed until each separate YES.

## Gates (all default false)

| Gate | Constant / artifact | SHA256 | Separate YES name |
|------|---------------------|--------|-------------------|
| Branding writers | `SALES_PARTNER_BRANDING_WRITES_ACTIVATED` | — | `AIPIFY.SALES_PARTNER.COMMERCIAL.BRANDING.SQL.APPLY.YES` |
| Branding SQL candidate | `docs/platform/sql-candidates/sales_partner_program_branding_v1.sql` | `b86bfcee2c4441cb38fb8aff488ef753ccf61e57137939f8c43a09f7915d32fe` | same |
| Email Production send | `SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED` | — | `AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.SEND.YES` |
| Email Staging send | `SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED` | — | `AIPIFY.SALES_PARTNER.COMMERCIAL.EMAIL.STAGING.SEND.YES` |
| PoA click persist (shared) | `AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED` | — | `AIPIFY.PRODUCT_OF_AIPIFY.ATTRIBUTION.PERSISTENCE.YES` |
| SP PoA attribution persist | `SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED` | — | `AIPIFY.SALES_PARTNER.PRODUCT_OF_AIPIFY.ATTRIBUTION.PERSISTENCE.YES` |
| SP PoA attribution SQL | `supabase/migrations/candidates/20261129000000_sales_partner_product_of_aipify_attribution_persistence_v1.sql` | `006f1c3fe524e5e00b365af5dc54330243eae4101cabcabe306ab9ebc3548fcc` | same |
| Marketing materials Production writers | marketing activation gates (#571) | — | Materials Production YES |
| Marketing storage / embed | marketing activation gates (#571) | — | Materials Production YES |

## Dependencies

- Email send reuses existing Core outbox/transport (Agent 3) — no parallel mailer.
- Invoice/receipt and payment recovery evidence from Agent 1 billing SoR.
- Checkout/Stripe/catalog prices remain Agent 1.
- Branding SQL does not enable email send or checkout.
- Attribution SQL stores hashed fields only — never raw buyer PII.

## Evidence required before flipping any gate

1. Owner YES message naming the exact gate.
2. SHA256 of SQL candidate (when SQL) recorded in activation note.
3. Staging proof for email (preview → staging send → transport accept) before Production send YES.
4. Attribution: hashed click idempotency proven; no raw buyer PII in table.
5. Branding: apply candidate → APP save → reload → Platform read-back.
6. commission_paid: settlement evidence only (earned ≠ paid).
7. invoice_receipt: Agent 1 billing SoR invoice id only.

## Rollback / containment

- Flip constants back to `false`.
- Do not hard-delete audit/history rows if SQL was applied.
- Branding: stop writers; keep table; defaults-only read path.
- Attribution: stop RPC writes; click redirect remains live without persistence.

## Owner fill-in (leave blank until YES)

```
GATE:
YES_REF:
SHA256:
ENVIRONMENT: Staging | Production
APPLIED_AT:
APPLIED_BY:
STAGING_PROOF:
POSTFLIGHT:
```

## Non-goals

- Do not merge open PR #584 from this pack.
- Do not invent Stripe/checkout/entitlement (Agent 1).
- Do not create a parallel mailer — reuse Core outbox/transport.
- Do not claim E2E_VERIFIED or COMPLETE without real licensed tenant + transport proof.
