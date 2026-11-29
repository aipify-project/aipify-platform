# AGENT 2 — APP Core Dependency Resolution Master V13 — Exact decisions

**Status:** APPROVAL_READY · **Agent 2 does not apply from this work order**  
**Repo tip at authorship:** verify `origin/main` before apply  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`

One dependency chain. Do not expand YES beyond the named file/SHA/env.

---

## Decision 1 — Staging Bedrift identity/team prerequisite (REQUIRED FIRST)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/staging_bedrift_identity_team_prerequisite_v13.sql` |
| SHA256 | `b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999` |
| Env | Staging `auedugihkduoaikfusqe` only |
| Ledger | Schema-only candidate (not a numbered migration replay) |
| Risk | Medium — additive tables + replace/create RPCs; last-owner containment added |
| Side effects | Creates `organization_audit_logs`, `team_invitations`; installs MTA/IRP helpers and team RPCs |
| Does not | Seed · DROP existing · auth/2FA · email · Appearance · Production · data copy |
| Rollback | DROP listed functions/tables only if empty/created by this patch (see file header) |
| Postflight | `to_regprocedure` for each RPC · deny anon EXECUTE · suspend last owner raises · team center returns jsonb |

**Present before apply (verified):** `organizations`, `organization_users`, `organization_user_context`, `users`, `customers`, `_mta_app_user_id`, `_mta_membership_active`, `has_organization_permission`, `_presence_tenant_for_auth`, `_irp_has_permission`

**Missing before apply (verified):** `organization_audit_logs`, `team_invitations`, `_mta_map_user_role`, `_mta_create_audit_log`, `_mta_backfill_memberships`, `_mta_require_organization`, `_irp_require_permission`, `_irp_log_identity_event`, `_app_is_non_production_identity`, `get_customer_team_center`, `suspend_organization_user`, `update_organization_user_role`

**Copy-paste YES:**  
> Staging YES: apply `staging_bedrift_identity_team_prerequisite_v13.sql` SHA256 `b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999` to `auedugihkduoaikfusqe` only. No Production. No invite email. No Appearance. No DROP of unrelated objects.

---

## Decision 2 — Bedrift member status (after Decision 1 PASS)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql` |
| SHA256 | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` |
| Env | Staging only |
| Depends | Decision 1 PASS (`get_customer_team_center` baseline exists) |

**Copy-paste YES:**  
> Staging YES: apply `get_customer_team_center_member_status_v1.sql` SHA256 `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` to `auedugihkduoaikfusqe` only after prerequisite V13 PASS. No Production. No invite email.

---

## Decision 3 — Bedrift restore (after Decision 2 PASS)

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/restore_organization_user_v1.sql` |
| SHA256 | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` |
| Env | Staging only |
| Depends | Decision 1+2 PASS |

**Copy-paste YES:**  
> Staging YES: apply `restore_organization_user_v1.sql` SHA256 `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` to `auedugihkduoaikfusqe` only after member-status PASS. No Production.

---

## Decision 4 — Appearance published snapshot (independent of Bedrift)

| Step | File | SHA256 |
| --- | --- | --- |
| Schema | `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| Grants | `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

Draft settings already LIVE both envs. `WRITER_LIVE`/`PUBLISH_LIVE` stay false until separate YES. Visitor bind = freeze packet V9.

**Copy-paste YES:**  
> Staging YES: apply `website_kompis_appearance_published_snapshot_v1.sql` SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` to `auedugihkduoaikfusqe` only. No grants. No Production. No freeze.

Then grants SHA `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0`.

---

## Decision 5 — Production Bedrift / Appearance

Separate exact YES after Staging proof. Do not sync Staging data into Production.

---

## Visitor FAQ isolation note (no apply this job)

Production `search_tenant_public_visitor_knowledge` already uses exact install match OR (NULL AND active_verified_install_count = 1). Public-chain TS must not be edited. Staging function presence/body must be verified before any named SQL YES; prefer SQL-only if Staging lags.

---

## Forbidden without separate YES

SQL apply · Production · invite email send · OAuth secrets · checkout · WRITER/PUBLISH flags · public-chain freeze reopen · new Staging users · mass-send
