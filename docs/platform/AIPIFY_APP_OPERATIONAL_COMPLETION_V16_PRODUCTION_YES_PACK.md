# AGENT 2 — V16 Production Core YES pack (Bedrift + Appearance)

**Status:** APPROVAL_READY · **NOT APPLIED** · this work order is **not** SQL approval  
**Target:** Production `qbcqoixhrvhnuwphefvw` (Aipify Core) only  
**Staging `auedugihkduoaikfusqe`:** SQL 1–5 already APPLIED — **do not reapply** · **do not replay** `staging_bedrift_identity_team_prerequisite_v13.sql` on Production

Inspect date: 2026-11-29 (read-only MCP)

---

## Readonly catalog

### Staging (verify-only — already applied)

| Object | Present |
| --- | --- |
| `get_customer_team_center` + `ou.status` | yes |
| `restore_organization_user` | yes |
| `suspend` last-owner | yes |
| `website_kompis_appearance_published` + publish/public RPCs | yes |
| Team RPC `anon` EXECUTE | **denied** · `authenticated` allowed |
| Public appearance get `anon` EXECUTE | allowed (visitor read path) |

### Production (gaps)

| Object | Present |
| --- | --- |
| `get_customer_team_center()` | yes · body **lacks** `ou.status` |
| `suspend_organization_user` | yes · **no** last-owner containment |
| `restore_organization_user` | **no** |
| `website_kompis_appearance_settings` (draft) | yes |
| `website_kompis_appearance_published` + publish/public RPCs | **no** |
| `_irp_require_permission` / `_mta_require_organization` / `_irp_log_identity_event` | yes |
| `team_invitations` / `organization_users` | yes |

---

## Exact apply order (after separate owner YES)

| # | File | Full SHA256 | Effect | Skip if | Rollback |
| --- | --- | --- | --- | --- | --- |
| **0** (recommended safety) | `docs/platform/sql-candidates/suspend_organization_user_last_owner_containment_v1.sql` | `8bce00597357160694937c005177b1f54ce3fd0c1c2faf66b8acaaf5ab559e57` | REPLACE suspend with last-owner guard | body already contains last-owner exception | restore prior suspend body |
| **1** | `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` | members.status from `ou.status` | function already joins `ou.status` | prior get_customer_team_center |
| **2** | `docs/platform/sql-candidates/restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` | + restore RPC | `restore_organization_user(uuid)` exists identical | `DROP FUNCTION restore_organization_user(uuid)` |
| **3** | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` | published table + publish/public RPCs | table+RPCs already present | drop published table/RPCs per file header |
| **4** | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` | RLS + grants for public get | grants already match | revoke per file header |

**Not included:** Staging prerequisite · WRITER_LIVE · PUBLISH_LIVE · visitor bind · invite email · OAuth · checkout

Stop on SHA mismatch or missing dependency. No Production test writes. No public-chain edits.

---

## Copy-paste YES tokens (owner must send exact text)

> Production YES item 0: apply `suspend_organization_user_last_owner_containment_v1.sql` SHA256 `8bce00597357160694937c005177b1f54ce3fd0c1c2faf66b8acaaf5ab559e57` to `qbcqoixhrvhnuwphefvw` only. Not a Staging prerequisite replay.

> Production YES items 1–4: apply `get_customer_team_center_member_status_v1.sql` SHA256 `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857`, then `restore_organization_user_v1.sql` SHA256 `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91`, then `website_kompis_appearance_published_snapshot_v1.sql` SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a`, then `website_kompis_appearance_published_snapshot_grants_v1.sql` SHA256 `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` to `qbcqoixhrvhnuwphefvw` only, in order, after Staging PASS for the same SHAs. Skip identical. Stop on drift. No WRITER/PUBLISH/visitor bind. No invite email. No Staging prerequisite.

---

## Postflight (after apply)

1. `get_customer_team_center` definition contains `ou.status`
2. Suspend last owner → exception; restore suspended → active
3. `anon` EXECUTE denied on team mutate RPCs
4. Appearance published table exists; public get allowlisted DTO; table SELECT denied to anon
5. APP flags WRITER/PUBLISH remain false until separate YES
