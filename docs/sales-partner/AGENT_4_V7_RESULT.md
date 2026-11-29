# AIPIFY_SALES_PARTNER_OPERATIONAL_ACTIVATION_MASTER_V7 — RESULT

Agent 4 | aipify-project/aipify-platform  
Date: 2026-11-29  
Worktree: `/Users/veltrix/Development/wt-agent4-sp-operational-activation-v7-20261129`  
Branch: `feat/sales-partner-operational-activation-master-v7`  
HEAD (feature): `59de1f29d2369975db04cf2ff1507dcea08e3104`  
PR: https://github.com/aipify-project/aipify-platform/pull/607 (MERGED)  
Merge SHA: `dfb36567f27c1ef0483e310ad6fab5f017ec7a8a`  
#584: NOT MERGED (OPEN)

Canonical Downloads copy: `/Users/veltrix/Downloads/AIPIFY_SALES_PARTNER_OPERATIONAL_ACTIVATION_MASTER_V7_RESULT.text`

## Gates

| Gate | Status |
|------|--------|
| CODE_READY | PASS |
| LIVE | PASS — Production READY both projects for #607 |
| INTEGRATION_READY | PARTIAL — branding/attribution SQL + send/persist still need named YES |
| OPERATIONAL | NO for writers/send/persist/checkout (fail-closed). YES for public legal drafts + email preview renderer |
| E2E_VERIFIED | BLOCKED — no Staging send YES, no licensed tenant purchase, no auth E2E |
| COMPLETE | NO |

## Production

- aipify-platform (app.aipify.ai): `dpl_2JhtdMdH4DkdrLxfPKCwk86uxeLN` READY sha=dfb36567f
- aipify-platform-iz5z (aipify.ai): `dpl_EfB15UzLRDTpYgnHrm9LVGZwrjsF` READY sha=dfb36567f

Preview (pre-merge, SHA 59de1f29d):

- aipify-platform: `dpl_8TDTeNnMN2HvqSh3vAuoSVwULS8J` READY
- aipify-platform-iz5z: `dpl_HhhjV5qcfcBLArx97PBKEdbrPNqT` READY

## Preflight (read-only Core)

- Staging `auedugihkduoaikfusqe` / Production `qbcqoixhrvhnuwphefvw`
- `sales_partner_program_branding` **absent** both environments
- Attribution candidate **not applied**; Production already has `schema_migrations` version `20261129000000` for a different file — apply must use a **new timestamp**
- MM: `csp_sales_materials` + `mm_material_categories` / `mm_material_favorites` **present** on Production — **do not reapply**
- Missing access ≠ missing code for SQL/send/checkout

## Ordinary code shipped (not claimed operational)

- Seven-locale email copy (`lib/sales-partner-commercial-product/email-i18n.ts`)
- Agent 3 mapping: `message_received` → `seller_message_received`, `announcement_published` → `seller_announcement_published`
- Branding GET/PATCH no longer returns SQL SHA to the client; save stays 423; validation issues localized
- Seller materials default tab: Overview
- White-label default locales: en/no/sv/da/pl/uk/es
- Legal drafts: Brønnøysund office Daniel Hansens gate 7, 5008 Bergen; draft notices remain

## Fail-closed (unchanged)

- `SALES_PARTNER_BRANDING_WRITES_ACTIVATED=false`
- `SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED=false`
- `SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED=false`
- `SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED=false`
- `AIPIFY_PRODUCT_ATTRIBUTION_CLICK_PERSISTENCE_ACTIVATED=false`
- MM Production writers/storage/embed = false
- Checkout / Stripe — Agent 1

## Tests

`npx tsx --test` — pass: public-policy, commercial-product, email-engine, contract, attribution, sales-chrome-routes

## YES pack / legal

- `docs/sales-partner/AGENT_4_V7_YES_PACK.md`
- `docs/legal/AIPIFY_LEGAL_PUBLIC_PAGES_REVIEW_PACK_V7.md`

## Next owner actions (order)

1. Branding SQL Staging YES (exact SHA) then Production; then writer flag after RPC read-back. Rollback = close writer, no DROP.
2. Attribution persistence YES with a **new unused version** (not 20261129000000); SP persist flag; shared click persist is separate.
3. Staging send YES with exact recipient via Core outbox; then Production send after transport-accept evidence.
4. MM Production writers / storage / embed — existing #571 gates, do not reapply schema.
5. Agent 1 live purchase; legal owner review before removing draft notices.

## Non-goals preserved

#584 not merged. No SQL apply. No flag flip. No parallel mailer. No Stripe invention. No Kompis public-chain edits. No new users. No Production testwrites. No false COMPLETE.

STOP.
