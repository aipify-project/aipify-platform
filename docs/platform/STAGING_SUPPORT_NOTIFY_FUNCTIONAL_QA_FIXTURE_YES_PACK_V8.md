# Staging Support notify — bounded functional QA fixture YES pack V8

**Separate owner YES required.** Not authorized by V7/V8 completion job. No Production. No email.

## Why

Staging `auedugihkduoaikfusqe` has Support notify **V3 LIVE** (structural PASS) but cannot run functional/E2E:

| Check (read-only V8) | Value |
|---|---|
| `platform_admins` | **0** |
| `users` | **0** |
| Non-platform `companies` | **0** |
| `app_portal_support_requests` | **0** |
| `presence_notifications` / V3 send RPC | Present (do not reapply) |

No authorized Admin/APP session exists to discover without creating accounts.

## Exact scope (minimum)

1. **One** non-platform Staging company + **exactly one** `customers` row (APP tenant).
2. **One** platform_admin (or existing owner-approved Staging admin) with Support Center access.
3. **One** APP user membership on that company/customer (owner/admin/support role able to open `/app/support/requests/[id]`).
4. **One** APP support ticket on that company (not guest/platform).
5. Cleanup SQL that deletes only the synthetic rows created by this pack (idempotent key prefix `v8_support_notify_qa_`).

**Out of scope:** Production · email send · Agent 4 heartbeat · seeds outside listed rows · grants beyond existing RPCs · SUP-1067A439 · multi-customer ambiguity rows (covered by unit fixtures).

## Owner YES line (copy/paste when ready)

```text
YES AUTHOR Staging auedugihkduoaikfusqe bounded Support notify functional QA fixture
scope: 1 non-platform company + 1 unique customer + 1 platform admin access + 1 APP user + 1 ticket
prefix v8_support_notify_qa_; cleanup included; no Production; no email; no heartbeat.
```

## After fixture YES + apply

Owner browser recipe:

| Step | Who | Where | Expect |
|---|---|---|---|
| 1 | Platform Admin | Staging Platform Support Center | Open the fixture ticket |
| 2 | Admin | Send public reply (idempotency key once, replay once) | `inbox_persisted`; `notification_id` set; `presence_tenant_id` = unique customer; no body/PII in notification metadata |
| 3 | APP user | `/app/support/requests/{id}` + unread/bell | Deep link works; history `customer_visible` only |
| 4 | APP user | Customer reply | Admin inbound; internal notes never notify |
| 5 | Cleanup | Run pack cleanup | Synthetic rows gone |

**Functional PASS criteria:** steps 2–4 proven on Staging with screenshots/RPC response ids. Only then Production V3 apply (SHA `f6867357…`) is allowed under existing YES conditions.

## URLs (owner)

- Production public: `https://aipify.ai` (not for this QA)
- Platform Admin / APP Staging hosts: use the owner’s existing Staging deployment aliases (do not invent new domains). Supabase Staging ref: `auedugihkduoaikfusqe`.
