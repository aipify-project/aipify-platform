# AIPIFY_SUPPORT_OPERATIONAL_MASTER_V9 — Report

**Agent 3** · worktree `/Users/veltrix/Development/aipify-agent3-support-operational-v9`  
Branch: `feat/support-operational-master-v9` @ `948f5c75c` (#555)  
Production `aipify.ai`: `dpl_3VKfdCKAwsF6CBkY6Pi89Gykoefn` @ `948f5c75c` READY

## Phase status

| Phase | Status |
|---|---|
| A Staging fixture | **LIVE then CLEANED** (exact IDs) |
| B Functional Staging QA | **PASS** (authorized JWT harness sessions) |
| B Browser E2E | **BLOCKED** (harness auth users never signed in; no UI passwords) |
| C Production notify V3 | **LIVE** (SQL applied; no Production testwrites) |
| D GA4 | CODE_READY · INTEGRATION **BLOCKED** (env) |
| E GSC/SEO | Sitemap/robots verified · submit **BLOCKED** |
| F Email | Gates false · no send |
| COMPLETE | **NO** — browser E2E + GA4/GSC remain |

## A — Staging fixture (owner YES V8/V9)

Project: `auedugihkduoaikfusqe` only. Prefix `v8_support_notify_qa_`. Reused harness `auth.users` (no new passwords/secrets).

| Entity | Exact ID |
|---|---|
| company | `a1111111-1111-4111-8111-111111111101` |
| customer (= org) | `a2222222-2222-4222-8222-222222222201` |
| APP `users` row | `a3333333-3333-4333-8333-333333333301` |
| `platform_admins` row | `a4444444-4444-4444-8444-444444444401` |
| `organization_users` | `a5555555-5555-4555-8555-555555555501` |
| ticket | `a6666666-6666-4666-8666-666666666601` |
| Admin auth (reuse) | `f4bd3522-8b32-4a62-8563-aa68da907544` |
| APP auth (reuse) | `1735d241-630f-4499-a89a-47e72852f766` |

Customers for company at apply: **1**. Auth harness rows retained after cleanup.

## B — Functional Staging QA evidence

Authorized isolated sessions via `request.jwt.claim.sub` (no credential logging).

| Step | Result | Evidence IDs |
|---|---|---|
| Admin public reply | `ok` · `inbox_persisted` · `presence_tenant_id` = fixture customer · `notify_skip_reason` null | `notification_id=c33766c8-0421-46b1-911d-0b0966f28040` · `app_message_id=5484bead-84d5-4860-ab3c-14736445810c` |
| Deep link | `/app/support/requests/a6666666-6666-4666-8666-666666666601` | metadata `has_body_key=false` |
| Idempotent replay | `idempotent=true` · still **1** support_public_reply notification | same app_message_id |
| APP get history | `found=true` · support + customer messages `customer_visible` | — |
| Customer reply | `ok` · message `699c520f-da03-445b-be04-fb50280a3ce4` | status → `waiting_for_aipify` |
| Admin inbound | `get_platform_app_portal_support_request` found + customer_portal_reply timeline | — |
| Internal note | `platform_support_post_internal_note` · notif count remains **1** | — |
| Cross-tenant | APP get of foreign id → `found=false` | — |
| Local fail-closed fixtures | unit PASS | `support-notify-tenant.test.ts` |
| Cleanup | all fixture counts **0**; harness auth retained **2** | — |

**Structural PASS** (prior) · **Functional PASS** (this job) · **Browser E2E BLOCKED** (no signed-in UI sessions).

SUP-1067A439: not written.

## C — Production notify V3

| Field | Value |
|---|---|
| Project | `qbcqoixhrvhnuwphefvw` |
| File | `docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v3_fail_closed_unique_customer.sql` |
| SHA256 | `f6867357d1518625ab223e6ca7d832daa2fb16b3666509e48e603b961b33533e` |
| Ledger | `20261128231132` · `platform_support_public_reply_app_notify_v3_fail_closed_unique_customer` |
| Pre | presence + record_fn OK · already_v3=false · no dedupe |
| Post | fail-closed + skip_reason + calls notify · no oldest-pick · dedupe index · auth exec true · anon exec false |
| Testwrites | **none** |
| Rollback (not run) | restore send body from `20261127_…_send_public_reply_v1.sql`; drop dedupe index |

Staging foundation **not** installed in Production.

## D — GA4

Adapter fail-closed; Agent 4 consumes visitor-today; heartbeat untouched.  
Owner: set Preview `GA4_PROPERTY_ID` + `GA4_DATA_API_CREDENTIALS_JSON` (Viewer SA) → verify → Production env YES. No secrets created here.

## E — GSC / SEO

Sitemap 200 (6 approved URLs) · robots declares sitemap · hreflang 7 locales + x-default.  
GSC submit **BLOCKED** (no session). Legacy/freeze unchanged (no YES).

## F — Email / guest

`SUPPORT_EMAIL_TRANSPORT_ENABLED=false` · `SUPPORT_EMAIL_DELIVERY_LIVE=false`. No sends. Fixtures PASS.  
Future named-recipient pack (owner fills): (1) owner mailbox (2) support ops (3) discard/bounce — separate YES only.

## G — Cross-agent

Agent 1/2/4 contracts respected; no parallel systems; no UI redesign.

## Remaining owner actions

1. Optional browser E2E with real Staging UI login (harness users have no known passwords here)  
2. GA4 Preview → Production env  
3. GSC sitemap submit if access  
4. Email named recipients + separate YES (gates stay false until then)
