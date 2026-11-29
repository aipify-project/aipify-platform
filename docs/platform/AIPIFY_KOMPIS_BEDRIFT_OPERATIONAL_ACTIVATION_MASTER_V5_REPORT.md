# Kompis Bedrift Operational Activation Master V5 — Report

**Feature owner:** CUSTOMER APP (APP) · Core shared · no customer-specific code  
**Worktree:** `/Users/veltrix/Development/aipify-kompis-bedrift-operational-activation-v5-20261129`  
**Branch:** `agent/kompis-bedrift-operational-activation-master-v5-20261129`  
**Baseline:** `origin/main` (includes #572 / #574)

## A — Activation readiness

Unified YES pack: `AIPIFY_KOMPIS_BEDRIFT_OPERATIONAL_ACTIVATION_MASTER_V5_YES_PACK.md`

| Blocker | SHA256 / gate | Apply |
| --- | --- | --- |
| Team member status SQL | `0cd4902b…` | APPLY_BLOCKED |
| Restore user SQL | `ee604acc…` | APPLY_BLOCKED |
| Appearance schema/grants | `9c9f2baf…` / `2ddc6f47…` | APPLY_BLOCKED |
| Invite / system email | delivery false | OFF |
| Staging fixtures | V3 pack | BLOCKED sessions |

## B — Employees / invite

- Cancel pending invite via `cancel_invitation` (employee invitation id)
- Duplicate pending email blocked client-side
- Expiry shown from Core (`expires_at`, 14 days)
- Restore UI + API wired; Core RPC fail-closed until YES
- Role/suspend prior LIVE; member status list still needs status SQL

## C — Documents / knowledge

- Prior V4 loadError/retry retained; no public-chain / answer-engine edits

## D — Meetings / internal comms

- Cancel meeting via existing `update_app_portal_meeting` (status cancelled)
- Actions route prior LIVE; no Agent 3 seller/broadcast edits

## E — Appearance

- Snapshot candidates rehashed; `PUBLISH_LIVE=false`; no SQL apply; no freeze mutation

## F — Brand / system email

- `lib/app-portal/team/bedrift-system-email.ts` — Agent 4 owns white-label; Bedrift consumes; send OFF

## G — Dashboard / commercial

- Prior activity/next-actions LIVE; checkout/provision/presence remain false

## H — QA

- Local contracts V5 PASS · local PG restore PASS · Staging E2E BLOCKED
