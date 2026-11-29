# AGENT 2 — V17 Production Core YES pack

**Status:** APPROVAL_READY · **NOT APPLIED** · this work order is **not** SQL approval  
**Target:** Production `qbcqoixhrvhnuwphefvw` only  
**Staging:** do **not** replay V14 prerequisite · VOC table absent on Staging — VOC item is Production-only until Staging foundation exists

---

## A — Feedback persist (P0 root cause)

| # | File | Full SHA256 | Effect | Skip if | Rollback |
| --- | --- | --- | --- | --- | --- |
| **V17-F1** | `docs/platform/sql-candidates/submit_voc_feedback_company_id_alignment_v1.sql` | `7e789faa9b10bcca51f844a04aff70815f971c2cc6d3b8b89eb4117eb7c05171` | submit/history use `company_id` from `_app_resolve_customer_tenant_for_auth` | body already resolves `company_id` via that helper | restore prior function bodies |

**Root cause:** `submit_voc_feedback` stored `_presence_tenant_for_auth()` (= `organization_id`) into `voc_feedback_submissions.company_id` FK → `companies(id)`. Production org↔company id overlap = **0**. Every submit fails FK; row_count = 0.

**Not included:** invite email · admin reply text column · notification email · Staging VOC table create

### Copy-paste YES token

> Production YES V17-F1: apply `submit_voc_feedback_company_id_alignment_v1.sql` SHA256 `7e789faa9b10bcca51f844a04aff70815f971c2cc6d3b8b89eb4117eb7c05171` to `qbcqoixhrvhnuwphefvw` only. Skip if identical. Stop on drift. No email. No Staging prerequisite.

### Postflight

1. `submit_voc_feedback` definition contains `_app_resolve_customer_tenant_for_auth` and `company_id`
2. Authenticated APP submit persists one row under the tenant `companies.id`
3. History returns that row for the same user
4. `anon` EXECUTE remains revoked on both RPCs

---

## B — Bedrift / Appearance (unchanged V16 pack — still gaps)

Reuse exact tokens from `docs/platform/AIPIFY_APP_OPERATIONAL_COMPLETION_V16_PRODUCTION_YES_PACK.md`.

| # | File | Full SHA256 |
| --- | --- | --- |
| 0 | `suspend_organization_user_last_owner_containment_v1.sql` | `8bce00597357160694937c005177b1f54ce3fd0c1c2faf66b8acaaf5ab559e57` |
| 1 | `get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` |
| 2 | `restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` |
| 3 | `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| 4 | `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

**2026-11-29 Production preflight:** member `ou.status` false · restore false · suspend last-owner false · appearance published false · WRITER/PUBLISH/visitor-bind remain false.

**Recommended order after separate YES:** V17-F1 (feedback) can apply independently of Bedrift 0–4. Bedrift 0→1→2 then Appearance 3→4. No Staging prerequisite replay.
