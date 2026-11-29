# AGENT 2 — APP CORE ACTIVATION EXECUTION V14 — RESULT

Status: **CODE_READY** (ordinary APP honesty + Production pack). Staging SQL **SKIP** — work order is not `YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4`. **Not OPERATIONAL / E2E / COMPLETE.**

Repo `aipify-project/aipify-platform`. origin/main at start: `7d2fccab7`. Isolated worktree. #584 not merged.

## Delivery (ordinary)

| | |
| --- | --- |
| PR | [#625](https://github.com/aipify-project/aipify-platform/pull/625) MERGED |
| Merge SHA | `7da25105255aea31b3ebb1cfdfe83b9ad21caf8e` |
| Production READY `aipify-platform` | `dpl_6RrvCEbS6eMebE95niYtXmwNbegj` |
| Production READY `aipify-platform-iz5z` | `dpl_4juJm6tX2q4maF5HYXDyLkPQ9K73` |


## SQL — SKIP (token absent)

Token required: `YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4`  
Scope if sent: Staging `auedugihkduoaikfusqe` only; files 1→5 exact SHA below. This work order is not that token. V12 YES does not cover V13 prerequisite.

| # | File | SHA256 | Preflight | Applied |
| --- | --- | --- | --- | --- |
| 1 | `docs/platform/sql-candidates/staging_bedrift_identity_team_prerequisite_v13.sql` | `b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999` | Staging missing helpers/tables/RPCs — **required first** | NO |
| 2 | `get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` | blocked until 1 PASS | NO |
| 3 | `restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` | blocked until 2 PASS | NO |
| 4 | `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` | draft + org/install/domain deps **present**; published table **absent** | NO |
| 5 | `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` | after 4 PASS | NO |

YES_REF: none. Ledger: none written.

### Staging inspect (read-only)

Missing: `organization_audit_logs`, `team_invitations`, `_mta_require_organization`, `_irp_require_permission`, `_irp_log_identity_event`, `_app_is_non_production_identity`, `get_customer_team_center`, suspend, update role, restore.  
Present: `organization_users.status`, `has_organization_permission(text)`, `_presence_tenant_for_auth`, `_irp_has_permission`, `_mta_app_user_id`, appearance **draft**, `get_app_organization_context`, installations, customer_domains.  
Visitor FAQ exact-one: **LIVE** — SKIP reapply.

### Appearance flags

`WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=false` · `PUBLISH_LIVE=false`. Freeze/bind not opened.

## Independent APP (no SQL)

- Team Center: missing `get_customer_team_center` shows existing unavailable copy instead of a retry/load error (no technical RPC string).
- Restore remains fail-closed `restore_unavailable` (503) until file 3.
- Invite email still disconnected (`TEAM_INVITE_DELIVERY_CONNECTED=false`).
- Multi-website purchase CTA still fail-closed (Agent 1).
- Stripe/Canva remain hidden.
- Visitor FAQ isolation already LIVE both envs.

## Production pack (prepared, not applied)

See `docs/platform/AIPIFY_APP_CORE_ACTIVATION_EXECUTION_V14_PRODUCTION_PACK.md`.  
Skip Staging prerequisite on Production. Member-status still needed (hardcoded active). Restore missing. Appearance published missing. Extra remaining YES: last-owner containment + revoke anon EXECUTE on existing team RPCs (anon currently has EXECUTE on Production team_center and suspend).

## Skill

| Function | CODE_READY | INTEGRATION_READY | LIVE | OPERATIONAL | E2E_VERIFIED | COMPLETE |
| --- | --- | --- | --- | --- | --- | --- |
| Bedrift Staging Core | YES (candidates) | NO | ordinary UI honesty | NO | NO | NO |
| Appearance published | YES (candidates) | NO | draft only | NO | NO | NO |
| Design Pack | entitlement path | Agent 1 | flags false | NO | NO | NO |
| Integrations | contracts LIVE | OAuth YES pending | hidden Stripe/Canva | partial | NO | NO |
| Multi-website | picker LIVE | purchase NO | fail-closed extra site | NO | NO | NO |
| Support | consume Agent 3 | — | V10 dashboard | not claimed | NO | NO |

## Remaining exact YES

1. Paste **`YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4`** (Staging files 1–5, SHA-locked).
2. Production member-status → restore → appearance snapshot → grants (separate).
3. Production last-owner + anon revoke.
4. Writer/publish/freeze · OAuth/secrets · invite email · Agent 1 checkout.

Independent while blocked: Agent 1 catalog/checkout; Agent 4 invite outbox; Agent 3 support Core. No further fail-closed UI churn required for Bedrift Core.

STOP. No Staging/Production SQL applied. No new users. No #584.
