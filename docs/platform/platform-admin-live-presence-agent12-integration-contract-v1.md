# Live presence heartbeat — Agent 1 / Agent 2 integration contract V1

**Owner:** Agent 4 (contract + Core apply)  
**Mount owners:** Agent 1 (APP shell) · Agent 2 (SELLER / Growth Partner shell)  
**Do not edit Agent 1/2 worktrees from Agent 4.**

## Shared artifacts (in repo)

| Piece | Path |
|---|---|
| Client helper | `lib/platform-portal/live-presence/client-heartbeat.ts` |
| Constants / TTL | `lib/platform-portal/live-presence/constants.ts` (`TTL=300s`, min interval `60s`) |
| Writers gate | `PLATFORM_LIVE_PRESENCE_WRITERS_ACTIVATED` (default **false** until owner YES) |
| API | `POST /api/live-presence/heartbeat` |
| Staging Core | Applied on `auedugihkduoaikfusqe` as `20261128211100` / `platform_admin_global_live_status_presence_snapshot_v1` |
| Production Core | Applied on `qbcqoixhrvhnuwphefvw` same ledger — **writers not activated** |

## Exact remaining YES (do not activate until owner says)

```text
YES PRODUCTION WRITER ACTIVATION — Agent 1 APP shell + Agent 2 SALE shell
mount sendLivePresenceHeartbeat; then set PLATFORM_LIVE_PRESENCE_WRITERS_ACTIVATED=true
```

## Mount rules (APP / SALE) — after YES only

1. Call `sendLivePresenceHeartbeat({ portal, clientInstanceId })` from **one** shell-level poller (not per page).
2. Portal claim:
   - APP → `app_customer`
   - SALE/Growth Partner → `seller`
3. Persist `createLivePresenceClientInstanceId()` per browser tab/session (dedupe tabs server-side by `auth_user_id + portal + client_instance_id`).
4. Interval ≥ `PLATFORM_LIVE_PRESENCE_HEARTBEAT_MIN_INTERVAL_MS` (60s). Pause when `document.hidden`; resume on focus.
5. On logout / session loss: stop polling; no further writes.
6. On network / 503 `not_measured`: backoff quietly — do not invent presence.
7. Identity/role/tenant: server derives from authenticated session — never trust client role claims beyond portal label verification.
8. Do not block navigation on heartbeat failures.

## Server guarantees (already)

- Portal claim verified server-side (no spoofing)
- Aggregates only in admin snapshot (no PII)
- Signed-in = distinct union across portals (never sum)
- Table revoked from `anon`/`authenticated` direct access; RLS on
- Online = distinct `auth_user_id` with `last_seen_at` within TTL 300s

## Out of scope for Agents 1/2

- Platform Admin topbar / traffic-status API (Agent 4)
- GA4 visitors (Agent 3)
- New retention/cleanup jobs beyond opportunistic per-user prune already in RPC
