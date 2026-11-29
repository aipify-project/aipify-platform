# AGENT 2 — APP CORE DEPENDENCY RESOLUTION MASTER V13 — RESULT

Status: **CODE_READY** / ordinary docs+pin tests **LIVE**. **Not OPERATIONAL / E2E / COMPLETE.** No SQL applied (work order forbids deriving apply approval).

Baseline `origin/main` at start: `29464bc43cee0f69b609b8f9a5423798a8b766eb`  
V11 `#611` `6d9855251` · V12 `#618` `c9afcf1bb` preserved (tip advanced with later independent PRs; not rolled back).

## Delivery (ordinary code)

| | |
| --- | --- |
| PR | [#623](https://github.com/aipify-project/aipify-platform/pull/623) MERGED |
| Merge SHA | `252b129ab0e4581af50579d48b15474ea0fa773b` |
| Branch tip commits | `6ab09963b` (docs) · `1ae291a37` (typecheck fix) |
| Production READY `aipify-platform` | `dpl_Dmk55dycyhcp5uC7GBq3GcLBacTG` (commit `252b129ab`) |
| Production READY `aipify-platform-iz5z` | `dpl_2dYSEYrWmD6xQDSEUyWQAtnEQC2y` (commit `252b129ab`) |
| CI | Vercel both projects pass on PR + Production success on merge SHA |

Main tip may advance after this merge; do not roll back later work.

## Phase A — Staging identity/team baseline

Read-only inspect **PASS**. Historical migration SHAs **match** brief (not blindly replayed).

| Object | Staging | Production |
| --- | --- | --- |
| organizations | present (7) | present |
| organization_users + status | present | present |
| organization_user_context | present | present |
| organization_audit_logs | **missing** | present |
| team_invitations | **missing** | present |
| _mta_app_user_id / _mta_membership_active / _irp_has_permission | present | present |
| _mta_require_organization(uuid) / _mta_backfill / _mta_create_audit_log / _mta_map_user_role | **missing** | present |
| _irp_require_permission(text,uuid) / _irp_log_identity_event | **missing** | present |
| _app_is_non_production_identity(text,text) / get_customer_team_center() | **missing** | present |
| suspend / update role | **missing** | present |
| restore_organization_user | missing (expected) | missing |
| appearance draft settings | present | present |
| appearance published snapshot | missing | missing |
| search_tenant_public_visitor_knowledge exact-one | **LIVE** | **LIVE** |

**Minimal schema-only candidate (not applied):**  
`docs/platform/sql-candidates/staging_bedrift_identity_team_prerequisite_v13.sql`  
SHA256 `b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999`  
Includes last-owner suspend/demote containment. No seed/auth copy/DROP.

Exact decisions file: `docs/platform/AIPIFY_APP_CORE_DEPENDENCY_RESOLUTION_MASTER_V13_YES_DECISIONS.md`

## Phase B — Bedrift

Blocked until Decision 1 YES. Member-status / restore SHAs unchanged and revalidated. APP restore remains fail-closed `restore_unavailable` when RPC absent (V12). Invite email OFF.

## Phase C — Appearance

Draft LIVE both envs. Published table still absent. Snapshot/grants SHAs revalidated. **Not applied.** WRITER/PUBLISH false. Freeze bind separate.

## Phase D — Design Pack

Design Studio page uses catalog entitlement + 10 theme IDs; no price hardcode; Product of Aipify via branding. Writer gate still closed → draft/preview gated honestly.

## Phase E — Integrations

Four methods + handoff + test/remove Core contracts unchanged. Stripe/Canva hidden. No OAuth/secrets YES.

## Phase F — Multi-website

Purchase fail-closed. Site scope from V11 retained.  
**Visitor FAQ:** Staging **and** Production `search_tenant_public_visitor_knowledge` already enforce exact install OR (NULL AND active_verified_install_count = 1). No public-chain TS edit. No isolation SQL apply needed for search RPC.

## Phase G — APP verification

No visual redesign. No Staging login / new users. Authenticated E2E blocked.

## Tests

- `lib/app-portal/core-dependency-resolution-v13.test.ts`
- catalog-visibility · handoff-v4 · multi-website purchase fail-closed (re-run)

## Skill

| Label | Value |
| --- | --- |
| CODE_READY | YES (prerequisite candidate + decisions) |
| INTEGRATION_READY | NO until Decision 1–3 Staging apply |
| LIVE | Ordinary docs/tests after this PR |
| OPERATIONAL | NO Bedrift on Staging |
| E2E_VERIFIED | NO |
| COMPLETE | NO |

## Owner next (exact order)

1. Paste Decision 1 Staging prerequisite YES (SHA `b5e9637d…`)  
2. Decision 2 member-status · Decision 3 restore  
3. Appearance snapshot then grants (independent)  
4. Production Bedrift/Appearance after Staging proof  
5. Agent 1 checkout · Agent 4 invite email · authorized E2E session

**Independent while waiting:** Design Studio entitlement once Agent 1 catalogs Design Pack; integrations OAuth secrets YES; no further fail-closed UI churn required for Bedrift.

STOP after RESULT. No SQL applied. No duplicate generic YES pack.
