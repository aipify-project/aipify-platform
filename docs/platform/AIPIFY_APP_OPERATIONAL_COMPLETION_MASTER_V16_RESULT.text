# AGENT 2 — AIPIFY_APP_OPERATIONAL_COMPLETION_MASTER_V16 — RESULT

Not E2E_VERIFIED · Not COMPLETE · No Production SQL applied · This RESULT is not SQL approval.

## Delivery pin

| Item | Value |
| --- | --- |
| Branch | `agent/app-operational-completion-v16` |
| PR | [#644](https://github.com/aipify-project/aipify-platform/pull/644) MERGED |
| Merge SHA | `b3647d1aa21d7365059e8c48b55590b6c361f76b` |
| Production aipify-platform | `dpl_EFKjMnwqXvcSn9Zcgma3Gn8E1tSd` READY · alias `app.aipify.ai` |
| Production aipify-platform-iz5z | `dpl_JEFHBxJ4cZJzMkkMu6L9tGymmYYz` READY · alias `aipify.ai` |

## A — Core readiness (read-only)

### Staging `auedugihkduoaikfusqe` (do **not** reapply)

| # | File | SHA256 | Status |
| --- | --- | --- | --- |
| 1 | `staging_bedrift_identity_team_prerequisite_v13.sql` | `b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999` | APPLIED prior |
| 2 | `get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` | APPLIED prior |
| 3 | `restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` | APPLIED prior |
| 4 | `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` | APPLIED prior |
| 5 | `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` | APPLIED prior |

Postflight retained: member `ou.status`, restore, last-owner suspend, appearance published + grants, anon EXECUTE denied on team mutate RPCs. WRITER/PUBLISH/visitor-bind still **false**.

### Production `qbcqoixhrvhnuwphefvw` (gaps — YES pack only)

| Object | Present |
| --- | --- |
| `get_customer_team_center` | yes · **no** `ou.status` |
| `suspend_organization_user` | yes · **no** last-owner |
| `restore_organization_user` | **no** |
| Appearance draft settings | yes |
| Appearance published + publish/public RPCs | **no** |
| IRP/MTA helpers | yes |

Consolidated YES pack (NOT APPLIED):  
`docs/platform/AIPIFY_APP_OPERATIONAL_COMPLETION_V16_PRODUCTION_YES_PACK.md`

| # | File | Full SHA256 | Env | Project |
| --- | --- | --- | --- | --- |
| 0 | `suspend_organization_user_last_owner_containment_v1.sql` | `8bce00597357160694937c005177b1f54ce3fd0c1c2faf66b8acaaf5ab559e57` | Production | `qbcqoixhrvhnuwphefvw` |
| 1 | `get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` | Production | `qbcqoixhrvhnuwphefvw` |
| 2 | `restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` | Production | `qbcqoixhrvhnuwphefvw` |
| 3 | `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` | Production | `qbcqoixhrvhnuwphefvw` |
| 4 | `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` | Production | `qbcqoixhrvhnuwphefvw` |

**Not included:** Staging prerequisite replay · WRITER · PUBLISH · visitor bind · invite email · OAuth · checkout.

## B — APP code changes this V16

| Route / function | Before | After | File | Test |
| --- | --- | --- | --- | --- |
| Team suspend last owner | Generic actionError | 409 `last_owner_protected` + localized message (7 locales) | `app/api/app/team/action/route.ts`, `TeamCenterPanel.tsx`, `team/page.tsx`, `render-pages.tsx`, `locales/*/dashboard.json` | operational-completion-v16.test |
| Settings denied empty | Default width | `AppLayoutClasses.page` | `app/app/settings/page.tsx` | same |
| Profile layout | Inconsistent padding | `pagePaddingX` + `pageWidth` 1560 | `app/app/profile/page.tsx` | same |
| Account notifications | Missing outer width | Same layout wrap | `app/app/account/notifications/page.tsx` | same |
| Production YES pack | Missing consolidated pack | Documented gaps + SHAs + copy-paste YES | YES pack + last-owner SQL candidate | SHA assert |
| #637/#638 regressions | — | Preserved (support knowledge href, support→requests, restoreBlocked, domain manage, ES) | unchanged this PR | same |

## C — Integrations / multi-website / commercial (coord)

| Surface | Status | Note |
| --- | --- | --- |
| Stripe/Canva catalog | Hidden (prior) | No change |
| Multi-website quote | Agent 1/Core | No hardcoded amounts; purchase not activated |
| Capacity unknown ≠ 0 | Already fail-closed | `billing-view-model` / bedrift capacity read |
| Sales Partner nav | Entitlement-gated | `resolveSalesPartnerNavAccess`; pending fulfillment shows unavailable — no fake active |
| #639 product store | Agent 1 | Not competed |
| Invite email | OFF | Agent 4 / separate YES |

## D — Gates still OFF

- `WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE = false`
- `WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE = false`
- Visitor presentation bind: not activated
- Authenticated E2E: **blocked** (no authorized session / no helper users)

## Skill matrix

| Surface | CODE_READY | INTEGRATION_READY | LIVE | OPERATIONAL | E2E | COMPLETE |
| --- | --- | --- | --- | --- | --- | --- |
| Staging Bedrift/Appearance schema | YES | Staging Core | APP after prior PRs | Staging schema yes | NO | NO |
| Production Bedrift/Appearance schema | YES pack only | NO until YES apply | NO | NO | NO | NO |
| Team last-owner APP honesty | YES | needs Prod SQL for full path | after this PR READY | partial (Staging OK) | NO | NO |
| Appearance draft UI honesty | YES | schema Staging; Prod gap | flags false | draft only | NO | NO |
| Layout / regression holds | YES | — | after this PR READY | — | NO | NO |
| Sales Partner entitlement UI | YES | waits Agent 1 fulfillment | nav fail-closed | pending Core proof | NO | NO |

## Remaining owner YES (actionable)

1. Production YES items 0–4 (exact tokens in YES pack) — **not approved by this file**
2. WRITER / PUBLISH / visitor bind — separate named YES
3. Invite email — Agent 4
4. OAuth / secrets / economic actions — separate YES
5. Authorized authenticated E2E session — owner-provided only

## Local tests run

- `lib/app-portal/operational-completion-v16.test.ts` PASS
- `lib/website-kompis-appearance/published-snapshot.test.ts` PASS
- `lib/website-kompis-appearance/activation-v7.test.ts` PASS
