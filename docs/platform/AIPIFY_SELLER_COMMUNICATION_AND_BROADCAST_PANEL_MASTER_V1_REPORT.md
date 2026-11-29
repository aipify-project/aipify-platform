# AIPIFY_SELLER_COMMUNICATION_AND_BROADCAST_PANEL_MASTER_V1 — Report

**Agent 3** · worktree `/Users/veltrix/Development/aipify-agent3-seller-communication-broadcast-v1`  
Branch: `feat/seller-communication-broadcast-panel-v1`  
HEAD: `9ce2cf84c` · PR [#570](https://github.com/aipify-project/aipify-platform/pull/570)  
Base: `origin/main` `77d525651`

## Phase status

| Phase | Status |
|---|---|
| A Baseline | Mapped existing CSP messages + Phase 272 announcements |
| B Seller message desk | **CODE_READY** — 3-column folders/list/thread + modal compose |
| C Announcement center | **CODE_READY** — load/error/denied/not-provisioned + recipient groups |
| D Sales Partner scope | Fail-closed unchanged; no UnoNight specialty; license activation not opened |
| E Notification bell | Unread count RPC still deferred (existing gate) |
| F Design / i18n | en/no/sv/da/pl/uk/es keys added |
| G Staging QA | **BLOCKED** — no authorized Staging sessions this job; Staging missing GACC tables |
| H Delivery | PR for ordinary safe code; SQL/apply/fanout remain YES |

## Root cause — stuck “Forbereder kunngjøringssenter…”

1. Panel treated failed fetch as `!center` and rendered **`labels.loading` again** (same string).  
2. API only checked auth user; Core rejected non-admins → 400 → stuck loading UX.  
3. Staging lacks Phase 272 tables/RPCs entirely → 503/not provisioned after this fix.

Fix: distinct forbidden / not_provisioned / error states + retry; `guardPrivilegedPlatformApi` on overview/actions.

## Functional deltas (this PR)

- `/platform/sellers/messages` — folders Inbox/Sent/Archive/Deleted; Archive/Deleted honest unavailable until folder-state YES; modal composer; mobile list→thread→back; multi-select review-only.
- `/platform/communications/announcement-center` — loading via `AipifyLoader`; error/denied/not-provisioned; broadcast groups Sellers / APP customers / Both (Both blocked); email channel unavailable copy; publish confirm; portal channels only.
- SQL candidates + YES pack for Staging GACC apply, folder state, unread count.

## Core inventory

| Surface | Staging | Production |
|---|---|---|
| `csp_partner_messages` + list/send/read RPCs | present | present |
| `global_announcements` + get/record RPCs | **missing** | present |
| Support Notify V3 `20261128231132` | unchanged | LIVE (not touched) |

## Remaining YES (priority)

1. Apply Phase 272 on Staging (existing migration)  
2. Authorized Staging sessions for message E2E (admin + seller, two sessions)  
3. Folder-state SQL candidate apply  
4. Unread count RPC apply → red bell E2E  
5. Dual “both” audience / fan-out design if required  

## Status labels

| Function | CODE_READY | INTEGRATION_READY | LIVE | E2E_VERIFIED | COMPLETE |
|---|---|---|---|---|---|
| Announcement center UX/API | yes | partial (Prod Core yes; Staging no) | after merge smoke | no | no |
| Seller message desk UX | yes | partial (CSP msgs live) | after merge smoke | no | no |
| Archive/trash persistence | no (candidate) | no | no | no | no |
| Partner red-bell unread | no (deferred RPC) | no | no | no | no |
| Mass broadcast QA | n/a (forbidden in Prod) | n/a | n/a | no | no |
