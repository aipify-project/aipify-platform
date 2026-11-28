# Support notify — exact approval pack V6 (fail-closed unique customer)

**Agent 3 · AIPIFY_SUPPORT_GROWTH_INTEGRATION_ACTIVATION_MASTER_V6**  
No apply in this job. V4/V5 YES does **not** cover this pack.

## Projects

| Env | Project ID |
|---|---|
| Staging | `auedugihkduoaikfusqe` |
| Production | `qbcqoixhrvhnuwphefvw` |

## Why V3 (not V2)

| Item | Evidence |
|---|---|
| Presence tenant | Production `presence_notifications.tenant_id` = `customers.id` (not `companies.id`) |
| V2 defect | Selects **oldest** customer for `company_id` (`ORDER BY created_at LIMIT 1`) — arbitrary under multi-customer |
| Production today | 4 companies with customers; **0** multi-customer companies — V2 would work *today* but violates V6 contract |
| Ticket shape | `app_portal_support_requests` has `company_id` / `partner_id` / `guest_contact_id` — no `customer_id` |
| Correct contract | Notify **only** when exactly **one** `customers` row for ticket `company_id` and company is not platform |
| Fail closed | `0` customers → skip · `>1` → skip · platform → skip · soft-fail never breaks reply |

V1 (`b599dab2…`) and V2 (`37b5963b…`) files remain **unchanged** under their SHAs. Prefer V3.

## Apply order (one YES block at a time)

### 1) Staging presence foundation (unchanged SHA)

| Field | Value |
|---|---|
| File | `docs/sql-candidates/20261128_staging_presence_notifications_foundation_for_support_notify_v1.sql` |
| SHA256 | `1e9dde4ceadff9acbe09222aad879a0f5b6ed888cba7f99cce81d03b4153a47a` |
| Scope | Staging only |
| Pre | Staging still missing `presence_notifications` / `record_presence_notification` (verified V6) |
| Agent 4 | Untouched |

```text
YES AUTHOR SQL APPLY Staging auedugihkduoaikfusqe
docs/sql-candidates/20261128_staging_presence_notifications_foundation_for_support_notify_v1.sql
SHA256 1e9dde4ceadff9acbe09222aad879a0f5b6ed888cba7f99cce81d03b4153a47a
presence foundation for support notify only; no seeds; no Production; Agent 4 heartbeat untouched.
```

### 2) Staging notify V3 (after foundation PASS)

| Field | Value |
|---|---|
| File | `docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v3_fail_closed_unique_customer.sql` |
| SHA256 | `f6867357d1518625ab223e6ca7d832daa2fb16b3666509e48e603b961b33533e` |
| Effect | After public reply: notify unique customer tenant only; deep link `/app/support/requests/{id}`; no body/PII; dedupe index; soft-fail; `notify_skip_reason` |
| Do not run | V1 `b599dab2…` · V2 `37b5963b…` in this stream |

```text
YES AUTHOR SQL APPLY Staging auedugihkduoaikfusqe
docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v3_fail_closed_unique_customer.sql
SHA256 f6867357d1518625ab223e6ca7d832daa2fb16b3666509e48e603b961b33533e
after foundation PASS; fail-closed unique customer notify; no email; no Production.
```

### 3) Production notify V3 (after real Staging verification)

```text
YES AUTHOR SQL APPLY Production qbcqoixhrvhnuwphefvw
docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v3_fail_closed_unique_customer.sql
SHA256 f6867357d1518625ab223e6ca7d832daa2fb16b3666509e48e603b961b33533e
after Staging foundation + V3 notify PASS; fail-closed unique customer; no email gates.
```

## Local proof (this job)

- `lib/platform-portal/support-center/support-notify-tenant.ts` — fail-closed resolver + chain fixtures
- `npx tsx lib/platform-portal/support-center/support-notify-tenant.test.ts` → PASS
- Fixtures cover: unique tenant, multi-customer ambiguity, missing customer, platform/guest skip, internal note never notify, cross-tenant isolation

## Owner E2E (authorized sessions only)

1. Non-platform APP tenant with **exactly one** customer: Admin send → APP unread/bell + deep link → history → customer reply → Admin inbound.
2. Platform / guest (e.g. SUP-1067A439): **read-only**; expect `notify_skip_reason=platform_company`.
3. Never Production testwrites without separate YES.

**E2E without sessions:** BLOCKED.

## Explicit non-goals

- No Production email gates (`SUPPORT_EMAIL_*` stay false)
- No Agent 4 heartbeat changes
- No V1/V2 apply under this pack
- No secrets in chat
