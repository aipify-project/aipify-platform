# AIPIFY_PUBLIC_WEBSITE_GLOBAL_COMMERCIAL_READINESS_MASTER_V11 — Report

**Agent 3** · worktree `/Users/veltrix/Development/aipify-agent3-public-commercial-readiness-v11`  
Branch: `feat/public-website-global-commercial-readiness-v11`  
Base: `origin/main` `b5d05ee07` (#561; includes #560 V10)

## Phase status

| Phase | Status |
|---|---|
| A Domain architecture | **CODE_READY** — mapped; dual-project hosting intentional; no DNS/domain moves |
| B Customer journey | **CODE_READY** — V10 path + V11 release targets; `purchaseCtaAllowed=false` |
| C Public design | Unchanged chrome (no redesign) |
| D SEO | **CODE_READY** — removed false same-URL hreflang; canonical-only |
| E GA4 | CODE_READY · INTEGRATION **BLOCKED** (env) |
| F Support | V3 **LIVE** · browser E2E **BLOCKED** · email gates false |
| COMPLETE | **NO** |

## Existing vs new

| Existing (verified) | New this job |
|---|---|
| Journey contract V10, sitemap 6 URLs, `/start` noindex, checkoutUnavailable | Host architecture module V11 |
| Support notify V3 ledger `20261128231132` | Removed false cookie-locale hreflang |
| Apex `/app` → `app.aipify.ai/app` 307 | CTA kind helper + release-target map |
| Dual Vercel projects same GitHub `main` | V11 report + tests |

## A — Domain architecture (read-only)

| Host | Vercel project | Role |
|---|---|---|
| `aipify.ai` | **aipify-platform-iz5z** (`prj_rekqU1SLEr3v2ifYuUkQ5d4fKR7j`) | Public marketing |
| `www.aipify.ai` | **aipify-platform-iz5z** | Public marketing (canonical → apex) |
| `super.aipify.ai` | **aipify-platform-iz5z** | Super Admin |
| `app.aipify.ai` | **aipify-platform** (`prj_tPgcqwgUAAkGvBy802arVXVYf1fv`) | Customer APP |

Both projects deploy from `aipify-project/aipify-platform` `main`. Missing apex on `aipify-platform` is **not** an error — apex belongs on iz5z. No domain/DNS/redirect changes (no YES).

Code: `lib/marketing/public-website-hosts-v11.ts`

Observed handoff: `https://aipify.ai/app` → **307** `https://app.aipify.ai/app`.

## B — Journey

`/` → `/#product` → `/#pricing` → `/start` → `/login` → `/app` (APP project) → gated checkout (Agent 1) → `/contact/support`  
Partners: `/growth-partners` ≠ `/certified-sales-partner` (not paid SKUs).  
Live smoke: `checkoutUnavailable` present; `/start` noindex.

## D — SEO fix (functional)

V10 emitted reciprocal hreflang for cookie locales at the **same** URL. V11 policy: that is a false alternate.  
Public pages now emit **canonical only**. Helper `buildPublicCookieLocaleLanguages()` returns `{}`.

## E — GA4 owner guide

Projects that need server-only env (Preview first, then Production YES):

1. **aipify-platform-iz5z** (apex public)  
2. **aipify-platform** (app)

Keys (do not paste secrets): `GA4_PROPERTY_ID`, `GA4_DATA_API_CREDENTIALS_JSON` (or `GOOGLE_APPLICATION_CREDENTIALS`).  
Adapter: `lib/platform-portal/visitor-today-ga4-adapter.ts` (fail-closed; unknown ≠ 0).  
Agent 4 consumes visitor-today DTO; no heartbeat edits.

GSC: submit sitemap only with authorized access to the property covering **aipify.ai**; else BLOCKED.

## F — Support

Ledger `20261128231132` present. No reapply / Prod testwrites. Email gates false. Harness auth 2 retained (YES to delete). Browser E2E BLOCKED.

Named recipients (owner fills + separate YES): (1) owner mailbox (2) support ops (3) discard/bounce.

## Tests

- `npx tsx lib/marketing/public-website-hosts-v11.test.ts`
- `npx tsx lib/marketing/public-customer-journey-v10.test.ts`
- conversion-journey + support-intake PASS

## Remaining owner actions

1. Optional: www→apex 301 only with exact YES  
2. GA4 Preview→Production on **both** Vercel projects  
3. GSC sitemap submit if access  
4. Browser E2E with real Staging UI login  
5. Email named recipients + YES  
6. Optional harness auth cleanup YES  
