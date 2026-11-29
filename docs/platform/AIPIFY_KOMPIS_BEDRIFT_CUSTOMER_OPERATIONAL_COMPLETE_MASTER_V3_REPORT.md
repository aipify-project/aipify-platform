# Kompis Bedrift Customer Operational Complete Master V3 — Report

**Agent 2** · Feature owner: **CUSTOMER APP**  
**Branch:** `agent/kompis-bedrift-customer-operational-master-v3-20261129`  
**Baseline:** `origin/main` @ `77d525651` (#564 + #566 ancestors) · `PRODUCTION_CORE_RELEASE_GATE=PASS`

## Workflow matrix (UI → API → RPC)

| Function | UI | API | Core RPC | Auth | Persist | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Dashboard capacity/activity | `/app/kompis-bedrift` | server loaders | license + docs/EKE/comms/meetings | session | read | LIVE |
| Role next actions | dashboard | — | `get_app_organization_context` | session | — | LIVE |
| Team list | TeamCenterPanel | client | `get_customer_team_center` | session | read | LIVE |
| Role change | Team actions | `POST /api/app/team/action` | `update_organization_user_role` | `users.update` | organization_users | LIVE |
| Suspend | Team actions | same | `suspend_organization_user` | `users.update` | organization_users | LIVE* |
| Invite email | inviteSoon banner | prepare helper | stub `invite_organization_user` | — | none | BLOCKED |
| Documents | DocumentManagementPanel | `/api/app/documents*` | document center/action | documents.* | metadata | LIVE |
| Knowledge | EKE panel | `/api/employee-knowledge*` | EKE RPCs | EKE | items | LIVE |
| Comms | CommunicationsPanel | `/api/aipify/communications` | list/create | communications.* | yes | LIVE |
| Meetings | MeetingsPanel | `/api/aipify/meetings` | list/create | meetings.* + ready context | yes | LIVE |
| Appearance publish | — | adapter | published SQL candidate | — | not applied | CODE_READY |

\*Team list still hardcodes member `status: active` from `users` — suspend persists on `organization_users` but may not reflect in list until Core list RPC enhancement (separate YES).

## Appearance published snapshot (unchanged apply block)

- Schema SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a`  
- Grants SHA256 `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0`  
- Packet: `AIPIFY_APPEARANCE_PUBLISHED_SNAPSHOT_YES_PACKET_V2.md`  
- Brief legacy SHA `7c849aca…` superseded by V2 candidate above

## Commercial handoff

Agent 1: Stripe / license / provision · Agent 4: presence  
Gates remain false — no fake activation, no UnoNight special path.

## Exact YES packs

1. Appearance published snapshot Staging→Production (V2 packet)  
2. Team invite transport live (V3 invite packet)  
3. Staging Bedrift session fixtures (V3 fixture pack)  
4. Optional: enhance `get_customer_team_center` to surface `organization_users.status`
