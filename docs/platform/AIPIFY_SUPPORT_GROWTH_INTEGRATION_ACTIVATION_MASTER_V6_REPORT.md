# AIPIFY_SUPPORT_GROWTH_INTEGRATION_ACTIVATION_MASTER_V6 — Report

**Agent 3** · `feat/support-growth-integration-activation-master-v6`  
Worktree: `aipify-core-support-complete-two-way-communication-v1`  
Base: `origin/main` `@ 951b1bd9232af4af9f7e3ffbca143676026d4fbe` (#548)  
Production `aipify.ai`: `dpl_7sTjTwCYsxPJe43FStDLPbCGukyc` @ `141d18315c21d062ce4917e72f1aaec69b57bdac` (#547) READY — **lags #548**; re-verify after next main deploy.

Read prior: `docs/platform/AIPIFY_PUBLIC_GROWTH_SUPPORT_ACTIVATION_MASTER_V5_REPORT.md`

## Status gates

| Gate | Status |
|---|---|
| CODE_READY | **YES** — V3 notify + fail-closed resolver + fixtures |
| INTEGRATION_READY | **NO** — Staging foundation + V3 not applied |
| LIVE | **NO** — no SQL apply / no email / no env / no redirects |
| E2E_VERIFIED | **BLOCKED** — no authorized sessions |
| COMPLETE | **NO** |

## A — SQL security (authoring only)

### Staging foundation (unchanged)

| Field | Value |
|---|---|
| File | `docs/sql-candidates/20261128_staging_presence_notifications_foundation_for_support_notify_v1.sql` |
| SHA256 | `1e9dde4ceadff9acbe09222aad879a0f5b6ed888cba7f99cce81d03b4153a47a` |
| Staging preflight | `presence_notifications` / `record_presence_notification` still **null**; send RPC present |
| Agent 4 | Untouched |

### Notify candidates

| Candidate | SHA256 | Status |
|---|---|---|
| V1 `…_app_notify_v1.sql` | `b599dab2c473efa5df9d91088789f9a7d18da7fe50358455764b90333d8fe26a` | Unchanged — **do not run** (company_id as tenant) |
| V2 `…_app_notify_v2_customer_tenant.sql` | `37b5963b6e44917cbc1c984f1ace2ff5547eba223e2b0deadb7cfbb083f505ba` | Unchanged — **superseded** (oldest-customer pick) |
| **V3** `…_app_notify_v3_fail_closed_unique_customer.sql` | `f6867357d1518625ab223e6ca7d832daa2fb16b3666509e48e603b961b33533e` | **CODE_READY** — prefer this |

**V3 contract:** notify iff exactly one `customers` row for ticket `company_id` and not platform; else skip with `notify_skip_reason` (`platform_company` · `no_customer_for_company` · `ambiguous_multi_customer` · `notify_soft_fail`). Soft-fail never blocks inbox persist. Dedupe on `(tenant_id, metadata.app_message_id)`. No body/PII in notification. Deep link `/app/support/requests/{id}`.

**Production read-only proof (V6):**

- Companies with customers: 4 with exactly 1 customer · **0** multi-customer · max 1
- Recent tickets: non-platform company maps 1:1 to single customer; SUP-1067A439 is `is_platform=true` → skip notify
- Ticket columns: `company_id`, `partner_id`, `guest_contact_id` — no direct `customer_id`

Exact YES pack: `docs/platform/SUPPORT_NOTIFY_FAIL_CLOSED_APPROVAL_PACK_V6.md`

## B — Support chain fixtures

Local fixtures in `support-notify-tenant.ts` / `.test.ts` PASS:

| Fixture | Expect |
|---|---|
| unique-customer-app-tenant | notify that customer |
| ambiguous-multi-customer | skip `ambiguous_multi_customer` |
| missing-customer | skip `no_customer_for_company` |
| platform-guest-skip | skip `platform_company` |
| internal-note-never-notify | no notify (visibility gate) |
| cross-tenant-isolation | only company match |

Browser E2E: **BLOCKED** (no sessions). SUP-1067A439 read-only. No Production testwrites.

## C — GA4 (visitor-today / Agent 4)

| Item | Status |
|---|---|
| Adapter | `visitor-today-ga4-adapter.ts` fail-closed · metric `activeUsers` · unit PASS |
| Contract | `visitor-today-contract.ts` · Agent 4 statusbar wait |
| Env | Vercel env list API **403** this session — cannot re-confirm keys; V5: measurement ID present, `GA4_PROPERTY_ID` + Data API credentials **missing** |

Owner clicks (no secrets in chat):

1. GA4 Admin → Property settings → copy numeric **Property ID**
2. Service account **Viewer** on that property → JSON in secrets manager
3. Server-only: `GA4_PROPERTY_ID`, `GA4_DATA_API_CREDENTIALS_JSON` (or `GOOGLE_APPLICATION_CREDENTIALS`)
4. Staging/preview verify → separate Production YES

## D — GSC / sitemap

| Check | Result |
|---|---|
| `https://aipify.ai/sitemap.xml` | HTTP 200 · 6 locs · all `https://aipify.ai…` · no mailto |
| Canonical samples | `/`, `/growth-partners`, `/contact/support`, `/privacy` present |
| Hreflang | Present on home + growth-partners (8 attrs); legal/support pages may omit |
| GSC submit | **BLOCKED** — no authorized Search Console session here |

Owner (prior YES still valid if access exists): submit **only** `https://aipify.ai/sitemap.xml`.

## E — Email

| Item | Status |
|---|---|
| Fixtures | `email-transport.test.ts` PASS |
| Production gates | `SUPPORT_EMAIL_TRANSPORT_ENABLED` / `SUPPORT_EMAIL_DELIVERY_LIVE` remain **false** |
| Public pages | No `support@` / `partners@` mailto restore |
| Named recipients | Owner fills before any Staging send YES |

## F — Legacy / SEO / freeze

### Exact matrix (`lib/marketing/public-legacy-activation-matrix-v3.ts` — 41 rows)

Protected keep: `/`, `/privacy`, `/terms`, `/contact/support`, `/growth-partners`, `/certified-sales-partner`, `/start`, partner apply/cert verify, auth/attribution portals.

Already LIVE 301s: `/become-a-partner`→`/growth-partners`, `/contact`→`/contact/support`, hubs → stories/knowledge/pricing anchors, etc.

**Propose only (no apply):** product/pricing hubs → `#` sections; obsolete shells → 410; KC/stories → keep_noindex until YES.

No new 301/410/deletes without separate YES.

### Freeze drift (3 files — unchanged; no edit)

| File | Expected | Actual |
|---|---|---|
| `components/embed/WebsiteKompisEmbedWidget.tsx` | `73585a57…` | `4aa343c1…` |
| `lib/marketing/website-kompis-public-answer-policy.ts` | `ae14aacb…` | `24cde885…` |
| `lib/marketing/website-kompis-answer-feedback-server.ts` | `00600726…` | `1c4b273e…` |

See `docs/platform/PUBLIC_CHAIN_FREEZE_DRIFT_REPORT_V3.md`. Restore vs rebaseline requires named Website Kompis Public Chain YES.

Purchase analytics: coordinate Agent 1 (coreValidated) · consent + dedupe · no fake purchases.

## G — Agents / isolation

- Agent 1 commercial · Agent 2 APP inbox · Agent 4 visitor-today/`activeUsers` — no parallel foundations
- No Agent 4 heartbeat SQL
- Worktree stayed on Agent 3 branch from `origin/main`

## H — Owner action list

1. YES Staging foundation SHA `1e9dde4c…`
2. YES Staging notify V3 SHA `f6867357…` after foundation PASS
3. YES Production notify V3 same SHA after Staging verification
4. GA4 property + Data API env (server-only)
5. GSC sitemap submit if authorized
6. Staging email named recipients (gates stay false in Production)
7. Legacy/freeze later — separate YES

**Not COMPLETE.** No SQL apply / secrets / email send / redirects / freeze edits in V6.
