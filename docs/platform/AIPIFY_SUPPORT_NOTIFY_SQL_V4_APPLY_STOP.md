# Support notify SQL V4 — APPLY STOP

**Date:** 2026-11-28  
**Candidate:** `docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v1.sql`  
**SHA256:** `b599dab2c473efa5df9d91088789f9a7d18da7fe50358455764b90333d8fe26a` (re-verified)  
**Owner YES in AGENT_3_ACTIVATION_V4:** Staging then Production — **not executed**.

## Preflight results

### Staging `auedugihkduoaikfusqe`

| Check | Result |
|---|---|
| `platform_support_send_public_reply(...)` | exists |
| Notify block (`record_presence_notification`, deep link, soft-fail) | **absent** |
| `presence_notifications` table | **MISSING** |
| `record_presence_notification(...)` | **MISSING** |
| Dedupe index `presence_notifications_support_reply_msg_uidx` | absent |

**STOP reason:** Candidate creates index on `presence_notifications` and calls `record_presence_notification`. Staging cannot compile/verify that contract. Applying would fail or leave an unverifiable soft-fail path. No new SQL beyond the exact candidate is authorized in V4.

### Production `qbcqoixhrvhnuwphefvw`

| Check | Result |
|---|---|
| Send RPC | exists · grants `authenticated`, `service_role` |
| Notify block in send RPC | **absent** (false positive on substring inside `platform_support_public_reply_idempotency`) |
| `presence_notifications` + `record_presence_notification` | **present** |
| `companies.is_platform` | present |
| Dedupe index | absent |

Production **could** accept the candidate, but V4 rule: *no Production apply without passed Staging verification* → **BLOCKED**.

## Not applied

- Staging: no apply  
- Production: no apply  
- No ledger row for this candidate  
- Rollback: N/A (nothing applied)

## Exact next YES options (choose one)

```text
YES AUTHOR SQL Staging auedugihkduoaikfusqe: apply presence_notifications foundation
matching Production record_presence_notification contract, THEN apply
docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v1.sql
SHA256 b599dab2c473efa5df9d91088789f9a7d18da7fe50358455764b90333d8fe26a
```

```text
YES AUTHOR SQL Production-only OVERRIDE qbcqoixhrvhnuwphefvw
docs/sql-candidates/20261128_platform_support_public_reply_app_notify_v1.sql
SHA256 b599dab2c473efa5df9d91088789f9a7d18da7fe50358455764b90333d8fe26a
accepting Staging presence gap; document risk that Staging cannot mirror notify E2E.
```
