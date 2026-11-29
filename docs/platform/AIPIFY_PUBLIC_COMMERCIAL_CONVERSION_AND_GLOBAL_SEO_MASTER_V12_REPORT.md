# AIPIFY_PUBLIC_COMMERCIAL_CONVERSION_AND_GLOBAL_SEO_MASTER_V12 — Report

**Agent 3** · worktree `/Users/veltrix/Development/aipify-agent3-public-commercial-conversion-v12`  
Branch: `feat/public-commercial-conversion-global-seo-v12`  
HEAD: `bb6932a3c` · PR [#565](https://github.com/aipify-project/aipify-platform/pull/565) (**do not merge** until Agent 1 Production Core env)  
Base: `origin/main` `c06ca55a6` (includes #563 V11 · #564 · #559)

## Phase status

| Phase | Status |
|---|---|
| A Commercial product info | **CODE_READY** — catalog truth + partner CTA separation; no new SKUs; `purchaseCtaAllowed=false` |
| B Conversion journey | **CODE_READY** — V10/V11 path preserved; Growth Partners ≠ Certified Sales Partner CTAs |
| C B2B presentation | **CODE_READY** — partner section clarity + i18n en/no/sv/da/pl/uk/es; no redesign / freeze untouched |
| D Global SEO | **CODE_READY** — V11 host map + canonical-only hreflang retained; WebSite JSON-LD added |
| E GA4 / GSC | CODE_READY · INTEGRATION **BLOCKED** (no `GA4_PROPERTY_ID` / Data API creds; GSC not claimed here) |
| F Support | V3 ledger **LIVE** · browser E2E **BLOCKED** · email gates false |
| Production merge/deploy | **BLOCKED** until Agent 1 documents Production Core env |
| COMPLETE | **NO** |

## Existing vs new

| Existing (verified) | New this job |
|---|---|
| Host map V11 · honest hreflang · journey V10 | Partner CTA separation on sales page + labels |
| Support notify V3 ledger `20261128231132` | `certifiedPartnerCta` / `certifiedPartnerNote` in 7 locales |
| Apex `/app` → `app.aipify.ai/app` 307 | WebSite JSON-LD + V12 conversion contract |
| Dual Vercel projects same GitHub `main` | Merge gate constant; report + RESULT |

## A — Commercial product information

- Plans still from catalog (`plans-from-catalog`); checkout disabled / offer planned.
- Growth Partners apply: `/growth-partners#apply` (“Become a seller”).
- Certified Sales Partner: `/certified-sales-partner` — separate quiet CTA + note.
- No prices/discounts/reviews invented; Agent 1 owns checkout/entitlement.

## B — Conversion journey

`/` → `/#product` → `/#pricing` → `/start` (noindex) → `/login` → `/app` (APP project) → gated checkout → `/contact/support`  
Partners remain distinct paths. `COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed=false`.

## C — Presentation

Sales partner section now explains Certified Sales Partner as a separate Aipify Group AS recruitment path. Locale keys complete for en/no/sv/da/pl/uk/es. Website Kompis Public Chain freeze untouched.

## D — SEO (live smoke after V11)

Observed on Production (READY still includes V11 `80827d250`; newer main builds were QUEUED/BUILDING during verify):

| Check | Result |
|---|---|
| `https://aipify.ai/` | 200 · canonical `https://aipify.ai` · hreflang count 0 · checkout unavailable hint |
| `https://www.aipify.ai/` | 200 · same apex canonical · hreflang 0 |
| `https://aipify.ai/sitemap.xml` | 200 · 6 public URLs (home, privacy, terms, growth-partners, certified-sales-partner, contact/support) |
| `https://aipify.ai/robots.txt` | Host apex · Sitemap pointed · `/start` Allow · private routes Disallow |
| `https://aipify.ai/app` | 307 → `https://app.aipify.ai/app` |
| `https://aipify.ai/start` | 200 · `noindex, follow` |

Host map unchanged: apex/www/super → **aipify-platform-iz5z**; app → **aipify-platform**.

## E — GA4 / GSC

- Client: `NEXT_PUBLIC_GA_MEASUREMENT_ID` present on iz5z (value not decrypted).
- Server visitor-today Data API: **`GA4_PROPERTY_ID` / `GA4_DATA_API_CREDENTIALS_JSON` absent** on iz5z env list → INTEGRATION BLOCKED (same owner action as V11; both projects).
- GSC sitemap submit: not performed (no authorized property action this job).

## F — Support

- Production ledger `20261128231132` verified present (read-only). No reapply / fixtures / testwrites.
- `SUPPORT_EMAIL_TRANSPORT_ENABLED=false` · `SUPPORT_EMAIL_DELIVERY_LIVE=false`.
- Browser E2E remains BLOCKED (Staging UI login).

## Production merge gate

`PUBLIC_V12_PRODUCTION_MERGE_GATE` — do **not** merge/deploy until Agent 1 documents that Production `NEXT_PUBLIC_SUPABASE_URL` matches Production Core `qbcqoixhrvhnuwphefvw` (not Staging `auedugihkduoaikfusqe`). Work may stay on PR/Preview.

## Tests

- `npx tsx lib/marketing/public-commercial-conversion-v12.test.ts`
- `npx tsx lib/marketing/kompis-web-sales/plans-from-catalog.test.ts`
- `npx tsx lib/marketing/kompis-web-sales/structured-data.test.ts`
- `npx tsx lib/marketing/kompis-web-sales/sales-chrome-routes.test.ts`
- `npx tsx lib/marketing/public-customer-journey-v10.test.ts`
- `npx tsx lib/marketing/public-website-hosts-v11.test.ts`
- `npx tsx lib/marketing/kompis-web-sales/sales-route.test.ts`

## Remaining owner actions (priority)

1. **Agent 1** — document/correct Production Core env (`NEXT_PUBLIC_SUPABASE_URL` ↔ Production ref) before any Production-triggering merge  
2. **Agent 1** — commercial activation / `purchaseCtaAllowed` when ready  
3. GA4 Data API env on **both** Vercel projects (Preview → Production YES)  
4. GSC sitemap submit if authorized access  
5. Browser E2E Staging UI login  
6. Email named recipients + YES  
7. Optional www→apex 301 only with exact YES  
