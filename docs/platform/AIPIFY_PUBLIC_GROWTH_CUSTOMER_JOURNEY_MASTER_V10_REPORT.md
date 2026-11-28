# AIPIFY_PUBLIC_GROWTH_CUSTOMER_JOURNEY_MASTER_V10 — Report

**Agent 3** · worktree `/Users/veltrix/Development/aipify-agent3-public-growth-journey-v10`  
Branch: `feat/public-growth-customer-journey-master-v10`  
Base: `origin/main` `23f26e61b` (#558)

## Phase status

| Phase | Status |
|---|---|
| A Support V9 closeout | **LIVE** (SQL) · functional RPC PASS · browser E2E **BLOCKED** · app deploy #558 **BUILDING** at verification |
| B Public customer journey | **CODE_READY** — contract + partner distinction + purchase gate closed |
| C Quality / i18n | **CODE_READY** — no redesign; locales via existing cookie UI; Kompis/Buddy naming preserved |
| D SEO | **CODE_READY** (hreflang helper) · Production smoke canonical/sitemap/robots OK · CSP/privacy/terms/support get languages on merge |
| E GA4 / GSC | CODE_READY · INTEGRATION **BLOCKED** (env / GSC submit) |
| F Email | Gates **false** · no send |
| COMPLETE | **NO** — browser E2E + GA4/GSC/email remain |

## A — Support V9 closeout (read-only)

| Check | Result |
|---|---|
| Production ledger `20261128231132` | Present · `platform_support_public_reply_app_notify_v3_fail_closed_unique_customer` |
| Function markers | `v_customer_count = 1` · `platform_company` skip · `record_presence_notification` · comment “never pick arbitrary oldest” · **no** `ORDER BY created_at ASC` oldest-pick |
| Reapply / testwrites | **None** this job |
| Staging fixtures | Exact IDs cleaned (counts 0) |
| Harness auth retained | `f4bd3522…` · `1735d241…` (2) — cleanup candidate only with separate exact YES |
| `platform_admins` for harness | 0 (cleaned) |
| Browser E2E | **BLOCKED** — no authorized UI session passwords |
| SUP-1067A439 | Untouched |
| Production app HEAD | Merge `23f26e61b` deploy `dpl_8mA2JsXAFbytpLG78TGbdUkWAghf` reached **READY** (aliases include `app.aipify.ai`) after verify start |

## B — Public journey contract

Source: `lib/marketing/public-customer-journey-v10.ts`

Ordered path: `/` → `/#product` → `/#pricing` → `/start` (noindex) → `/login` → `/app` (Agent 2) → authorized checkout (Agent 1, gated) → `/contact/support` · partners: `/growth-partners` vs `/certified-sales-partner` (not paid SKUs).

`PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED` = `COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed` = **false**.

## C — Quality

No general redesign. Reused Kompis Web sales chrome. Honest `checkoutUnavailable` on live home. No invented prices/reviews/counts. Website Kompis Public Chain untouched.

## D — SEO

| Item | Evidence |
|---|---|
| Sitemap | `https://aipify.ai/sitemap.xml` 200 — 6 URLs match `PUBLIC_SITEMAP_PATHS_V10` |
| robots | Declares sitemap; `/start` Allow + noindex; APP/Platform Disallow |
| Home hreflang | en/no/sv/da/pl/uk/es + x-default (live) |
| Growth Partners hreflang | Present (live) |
| CSP / support / privacy / terms | Shared `buildPublicCookieLocaleLanguages()` in merge `d8ca3fc0e` |
| Post-deploy proof | **`app.aipify.ai`**: support shows 8 locales + x-default hreflang |
| Apex `aipify.ai` | Not listed on `aipify-platform` project domains (only `app.aipify.ai` + `*.vercel.app`). Apex support/privacy/terms still lack new languages after Production READY — owner must attach/align apex domain assignment (no domain changes this job). |
| `/start` | Intentional noindex · not in sitemap |
| Legacy redirects / freeze | Unchanged · no YES |

## E — GA4 / GSC

- Conversion contract notes public discovery = `page_view` on `/` (+ anchors); purchases stay coreValidated.
- Owner: Preview then Production `GA4_PROPERTY_ID` + `GA4_DATA_API_CREDENTIALS_JSON` (Viewer SA). No secrets created.
- GSC sitemap submit **BLOCKED** (no authorized session). Indexing not claimed.

## F — Email

`SUPPORT_EMAIL_TRANSPORT_ENABLED=false` · `SUPPORT_EMAIL_DELIVERY_LIVE=false`. Guest token flow preserved. No mailto reintroduction.

Named-recipient owner pack (unchanged): (1) owner mailbox (2) support ops (3) discard/bounce — separate YES.

## File changes

- `lib/marketing/public-customer-journey-v10.ts` (+ test)
- `lib/marketing/kompis-web-sales/sales-metadata.ts` — `buildPublicCookieLocaleLanguages`
- `app/(kompis-sales)/{certified-sales-partner,contact/support,growth-partners,privacy,terms}/page.tsx` — hreflang
- `lib/product-analytics/conversion-journey-contract.ts` — journey note
- `app/sitemap.ts` — comment align V10

## Cross-agent

Agent 1 pricing/checkout · Agent 2 Bedrift/APP/Appearance · Agent 4 assets/GA4 topbar — respected; no parallel systems.

## Remaining owner actions

1. Align apex `aipify.ai` to the same Production deployment as `app.aipify.ai` (domain not on `aipify-platform` today)  
2. Optional browser E2E with real Staging UI login  
3. GA4 Preview → Production env  
4. GSC sitemap submit if access  
5. Email named recipients + separate YES  
6. Optional: delete Staging harness auth users only with exact YES (currently retained intentionally)
