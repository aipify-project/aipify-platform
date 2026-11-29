# Kompis Bedrift Enterprise Operational Master V2 — Report

**Agent 2** · Feature owner: **CUSTOMER APP** (+ Appearance Core candidates)  
**Branch:** `agent/kompis-bedrift-enterprise-operational-master-v2-20261129`  
**Baseline:** `origin/main` @ `80827d250` · PR #561 merged `b5d05ee07`

## Verdict

Bedrift hubs now surface **real Core counts** and **embedded operational panels** (knowledge/docs/comms/meetings). Appearance **published snapshot** SQL is complete with local PG proof and exact YES packets — **not applied**. Visitor bind and checkout remain blocked.

| Label | Scope |
| --- | --- |
| CODE_READY | Published SQL + grants candidates · adapter · YES packets · i18n |
| FUNCTIONAL_PASS | Dashboard activity · knowledge embed · docs/comms/meetings panels · local PG publish |
| INTEGRATION_READY | Employees (list) · connection hub |
| LIVE | Prior Production appearance schema/grants + writer env |
| E2E_VERIFIED | No (no authorized session) |
| COMPLETE | No |

## Phase matrix

| Phase | Working action | UI-only / gap | Evidence |
| --- | --- | --- | --- |
| A Appearance writer | Prior LIVE gate | Signed-in QA blocked | Ledgers Production `20261128230151`/`20261128230204` |
| A Published snapshot | Local PG publish→public DTO | Not applied · visitor bind blocked | SHA `9c9f2baf…` / grants `2ddc6f47…` |
| B Dashboard | License · capacity · activity counts | — | `loadBedriftOperationalSummary` |
| C Employees | Team list/roles | Invite create / email YES | Team Center `inviteSoon` |
| D Knowledge | EKE panel create/read/update | Public FAQ untouched | Embedded `EmployeeKnowledgeAdminPanel` |
| E Documents | List/search/action Core | No new buckets | `DocumentManagementPanel` |
| F Comms | List + create | No external email | `/api/aipify/communications` |
| G Meetings | List + create | No calendar sync | `/api/aipify/meetings` |
| H Connection | Nav + license | Provision false | provision-gate |
| I Stats | Capacity + counts | — | License + ops summary |
| J Commercial | Honest not_licensed | purchaseCtaAllowed=false | runtime gates |
| K Design | 1560 · subnav · 7 locales | — | portalStructure keys |
| L QA | Local fixtures | Browser E2E no | `*-v2.test.ts` |

## Exact YES package (not applied)

1. **Staging schema** `website_kompis_appearance_published_snapshot_v1.sql` SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` → `auedugihkduoaikfusqe`
2. **Staging grants** `website_kompis_appearance_published_snapshot_grants_v1.sql` SHA256 `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0`
3. **Production** same files after Staging PASS → `qbcqoixhrvhnuwphefvw`
4. **Public Chain bind YES** — published DTO read only (separate named approval)

Packet: `docs/platform/AIPIFY_APPEARANCE_PUBLISHED_SNAPSHOT_YES_PACKET_V2.md`

## Gates preserved

- `purchaseCtaAllowed=false`
- `WEBSITE_KOMPIS_SITE_PROVISION_LIVE=false`
- `APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE=false`
- `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE=false`
- `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=false` (kill-switch)

## Owner next steps

1. Apply published snapshot Staging → Production YES in order  
2. Public Chain visitor bind YES after grants  
3. Authorized Bedrift + appearance browser E2E  
4. Invite email / Stripe / provision remain Agent-owned separate YES
