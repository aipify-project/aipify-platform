# Kompis Bedrift Workspace Complete Master V4 — Report

**Feature owner:** CUSTOMER APP (APP layer)  
**Core authority:** shared Aipify Core RPCs only — no UnoNight special-case  
**Worktree:** `/Users/veltrix/Development/aipify-kompis-bedrift-workspace-complete-v4-20261129`  
**Branch:** `agent/kompis-bedrift-workspace-complete-master-v4-20261129`  
**Baseline:** `origin/main` @ `efdce232b` (includes #569 / #570)

## A — Operational function matrix (Bedrift)

| Surface | Read / write | Authoritative source | License / role | Status |
|---|---|---|---|---|
| `/app/kompis-bedrift` dashboard | read | `loadBedriftOperationalSummary` + capacity + product access RPCs | Bedrift product license | LIVE (activity + next-actions) |
| Team `/app/team` | read + role/suspend write | `get_customer_team_center` · `update_organization_user_role` · `suspend_organization_user` | `users.view` / `users.update` | LIVE (role/suspend) · invite prepare INTEGRATION_READY · member status APPLY_BLOCKED |
| Invite prepare | write (no email) | `perform_employee_management_action('invite_employee')` via `/api/app/employees/action` | admin + seat gate | CODE_READY / INTEGRATION_READY (email OFF) |
| Documents | read + gated write | Document Management Core RPCs | `documents.view` / manage | LIVE · loadError fail-closed |
| Knowledge / EKE | read | Employee knowledge / BDE fallbacks | role permissions | LIVE (existing) |
| Communications | read/write | existing app-portal comms Core | org-scoped | LIVE (#564/#566) |
| Meetings + follow-ups | read/write | `create_app_portal_meeting_action` via `/api/aipify/meetings/[id]/actions` | `meetings.view` / `meetings.manage` | LIVE (actions route added) |
| Appearance published snapshot | SQL candidate only | `website_kompis_appearance_published_snapshot_v1.sql` | install/domain | APPLY_BLOCKED |
| Commercial checkout/provision/presence | gated false | Agent 1 gates | — | BLOCKED (unchanged) |

## B — Employees / invite

- Role/suspend remain on `/api/app/team/action` (unchanged contracts).
- Invite UI prepares seat-gated invitation via employees action; shows setup_link; never claims email send.
- `TEAM_INVITE_DELIVERY_CONNECTED=false`.
- Member list still hardcodes `status: active` in Production Core until SQL candidate applied:
  - `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql`
  - SHA256 `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857`
  - Local disposable PG: compile + suspended status returned — **PASS** · Staging/Production apply — **NOT DONE**

## C — Documents / knowledge

- `DocumentManagementPanel` distinguishes load failure from access denied; retry control.
- Labels: `customerApp.documentManagement.loadError` / `retry` (en/no/sv/da/pl/uk/es).
- No new storage policies or Production test data.

## D — Communications / meetings

- Added `POST /api/aipify/meetings/[id]/actions` → `create_app_portal_meeting_action` with ready context + `meetings.manage`.
- `MeetingDetailPanel` fail-closed on load error with retry.
- No Agent 3 seller/broadcast surface edits.

## E — Workspace dashboard

- Activity note surfaces documents, documents pending review, knowledge items/pending/gaps, communications, meetings (honest unavailable when Core missing).
- Capacity + role next-actions preserved.
- Locales: `activityDocumentsPending` in all seven UI locales.

## F — Appearance

- Schema SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a`
- Grants SHA256 `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0`
- Writer LIVE (prior) · kill-switch / `PUBLISH_LIVE=false` · **no SQL apply**

## G — Commercial

- `purchaseCtaAllowed=false` · provision false · presence false — unchanged.

## H — QA

- Local contracts: `kompis-bedrift-workspace-complete-v4.test.ts` PASS · V3 regression PASS
- Staging browser/E2E: BLOCKED (no authorized sessions) — fixture pack V3 still applies
- No Production testwrites

## Gates kept closed

invite email · appearance SQL apply · checkout · provision · presence · media · public-chain freeze edits
