# AIPIFY_SUPPORT_GROWTH_OPERATIONAL_ACTIVATION_MASTER_V7 — Report

**Agent 3** · branch `feat/support-growth-integration-activation-master-v6` (PR #553 baseline `b45bf16185`)  
Worktree: `aipify-core-support-complete-two-way-communication-v1`  
`origin/main` at start of job: `3580b2d74` (#552) · Production `aipify.ai`: `dpl_7uws5DTXcvhYhZEXa1WH84j9wuyp` @ `951b1bd92` (#548) READY

## Status by phase

| Phase | Status | Evidence |
|---|---|---|
| A1 Staging foundation | **LIVE** (Staging) | Migration `staging_presence_notifications_foundation_for_support_notify_v1` · smoke `foundation_smoke_ok` |
| A2 Staging notify V3 | **LIVE** (Staging) | Migration `platform_support_public_reply_app_notify_v3_fail_closed_unique_customer` · structural markers PASS |
| A3 Production notify V3 | **BLOCKED** | No real Staging **functional** PASS (0 tickets · no authorized sessions · no seeds) |
| B Support chain | Structural **PASS** · Functional **BLOCKED** · E2E **BLOCKED** | See §B |
| C GA4 | CODE_READY adapter · INTEGRATION **BLOCKED** | fail-closed unit PASS; Data API env still missing |
| D GSC | Sitemap verified · submit **BLOCKED** | No Search Console session |
| E Email | CODE_READY verify · send **NOT authorized** | Gates remain false |
| F Legacy/freeze | Decision-ready · no edits | 3-file drift unchanged |
| COMPLETE | **NO** | Production notify + logged-in E2E remain |

## A — SQL applies (owner YES V7)

### SHA lock (STOP if drift — verified OK)

| File | SHA256 |
|---|---|
| `docs/sql-candidates/20261128_staging_presence_notifications_foundation_for_support_notify_v1.sql` | `1e9dde4ceadff9acbe09222aad879a0f5b6ed888cba7f99cce81d03b4153a47a` |
| `docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v3_fail_closed_unique_customer.sql` | `f6867357d1518625ab223e6ca7d832daa2fb16b3666509e48e603b961b33533e` |

V1/V2 **not** applied. Agent 4 heartbeat untouched. No email. No seeds. SUP-1067A439 untouched.

### 1) Staging foundation — LIVE

| Field | Value |
|---|---|
| Project | `auedugihkduoaikfusqe` |
| Ledger name | `staging_presence_notifications_foundation_for_support_notify_v1` |
| Pre | `presence_notifications` / `record_presence_notification` **null** |
| Post | table + fn present · RLS on · anon/auth table select **false** · auth execute **true** · `tenant_id` FK → `customers` · smoke insert/delete OK |
| Note | Column order `level` before `event_type` (vs Production order); named-column contract identical |
| Rollback (not run) | drop fn + drop table (Staging only; owner YES) |

### 2) Staging notify V3 — LIVE

| Field | Value |
|---|---|
| Project | `auedugihkduoaikfusqe` |
| Ledger name | `platform_support_public_reply_app_notify_v3_fail_closed_unique_customer` |
| Applied body | Exact candidate body from first `create unique index` (file SHA locked) |
| Post | `ambiguous_multi_customer` + `notify_skip_reason` present · **no** `ORDER BY created_at` oldest pick · dedupe index present · auth exec true · anon exec false |
| Auth probe | Call without platform auth → fail-closed (no unexpected success) |
| Rollback (not run) | restore prior send body from `20261127_…_send_public_reply_v1.sql`; drop dedupe index |

### 3) Production notify V3 — NOT applied

Blocked by V7 rule: Production only after **real functional** Staging PASS.  
Staging has **0** `app_portal_support_requests` rows; no authorized Admin/APP sessions; seeds forbidden.

```text
REMAINING OWNER YES (unchanged SHA) — only after Staging functional PASS:
YES AUTHOR SQL APPLY Production qbcqoixhrvhnuwphefvw
docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v3_fail_closed_unique_customer.sql
SHA256 f6867357d1518625ab223e6ca7d832daa2fb16b3666509e48e603b961b33533e
```

## B — Support chain QA

### Structural (PASS)

- Presence tenant = `customers.id` FK
- V3 fail-closed unique customer · soft-fail path · no body/PII fields in notify metadata builder
- Unit fixtures PASS (`support-notify-tenant.test.ts`): unique / multi / missing / platform / internal note / cross-tenant
- Email fixtures PASS; gates false

### Functional / E2E (BLOCKED)

| Gap | Detail |
|---|---|
| Tickets | Staging ticket count **0** — cannot exercise Admin send → APP unread |
| Sessions | No authorized Platform Admin / APP Staging sessions |
| Seeds | Forbidden |
| Production writes | Forbidden |

Owner unblock: authorized Staging Admin + APP sessions + existing non-platform ticket with exactly one customer → run full chain; then re-issue Production YES above.

## C — GA4

- Reused Agent 3 `visitor-today-ga4-adapter` + Agent 4 contract; unit PASS
- Null ≠ 0; delay labeled in adapter
- Owner: set server-only `GA4_PROPERTY_ID` + `GA4_DATA_API_CREDENTIALS_JSON` (Viewer SA); no secrets in chat; no heartbeat edits

## D — GSC

- `https://aipify.ai/sitemap.xml` 200 · approved apex URLs only
- Home hreflang: en/no/sv/da/pl/uk/es + x-default
- Submit **BLOCKED** (no authorized GSC session this job)

## E — Email

- **No send / no activation** (V7)
- `SUPPORT_EMAIL_TRANSPORT_ENABLED` / `SUPPORT_EMAIL_DELIVERY_LIVE` remain false
- Fixtures PASS; owner must name recipients before any future Staging send YES

## F — Legacy / freeze

- Exact dump: `docs/platform/PUBLIC_LEGACY_ACTIVATION_MATRIX_V3_EXACT_DUMP_V6.md` (41 rows)
- Freeze drift still 3 files — report V3; no restore/rebaseline without named Website Kompis Public Chain YES
- Public widget left untouched

## G — Agents / code merge

- Agent 1 purchase · Agent 2 APP inbox · Agent 4 visits — no parallel systems
- PR #553 CI: Vercel checks **pass**
- Production deploy evidence for #548 is current READY (`951b1bd92`); do not treat older READY as proof of newer merges

## Exact remaining owner actions

1. Staging functional QA with authorized sessions (full Support chain)
2. After PASS: Production V3 YES/apply (SHA above)
3. GA4 property + Data API env
4. GSC sitemap submit if access
5. Email: keep gates false until named Staging recipients + separate YES
6. Legacy/freeze: separate YES only
