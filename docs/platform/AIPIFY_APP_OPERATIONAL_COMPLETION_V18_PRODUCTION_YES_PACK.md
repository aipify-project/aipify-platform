# AGENT 2 — V18 Production Core YES pack

**Status:** APPROVAL_READY for remaining items · **this work order is not SQL approval**  
**Target:** Production `qbcqoixhrvhnuwphefvw` only  
**Staging:** do **not** replay Bedrift/Appearance foundation (already OK on Staging)

---

## Ledger (read-only 2026-11-29)

| Check | Production `qbcqoixhrvhnuwphefvw` |
| --- | --- |
| V17-F1 `submit_voc_feedback` uses `_app_resolve_customer_tenant_for_auth` | **APPLIED** (body match) |
| `voc_feedback_submissions` row_count | **0** (no authorized E2E/testwrite yet) |
| `admin_reply_text` column | **absent** |
| `organization_users.status` column | **present** |
| `suspend_organization_user` last-owner containment | **absent** |
| `restore_organization_user` | **absent** |
| Appearance published snapshot / grants | **absent** |
| Appearance WRITER / PUBLISH / visitor-bind | remain **false** until separate YES |

---

## A — Feedback (status)

| # | File | Full SHA256 | Status |
| --- | --- | --- | --- |
| **V17-F1** | `docs/platform/sql-candidates/submit_voc_feedback_company_id_alignment_v1.sql` | `7e789faa9b10bcca51f844a04aff70815f971c2cc6d3b8b89eb4117eb7c05171` | **APPLIED** — do not reapply |
| **V18-F2** | `docs/platform/sql-candidates/voc_feedback_admin_reply_text_v1.sql` | `3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2` | **NOT APPLIED** — Agent 3 owns follow-up RPC/`reply_customer`; APP already parses `admin_reply_text` when present |

### Copy-paste YES token (V18-F2 only)

> Production YES V18-F2: apply `voc_feedback_admin_reply_text_v1.sql` SHA256 `3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2` to `qbcqoixhrvhnuwphefvw` only. Skip if column exists. Stop on drift. No email. Coordinate Agent 3 RPC before claiming customer-visible replies.

**Not included:** email transport · Presence push · Production testwrite · Staging VOC create

---

## B — Bedrift / Appearance (unchanged V16 tokens — still gaps)

Reuse exact tokens from `docs/platform/AIPIFY_APP_OPERATIONAL_COMPLETION_V16_PRODUCTION_YES_PACK.md`.

| # | File | Full SHA256 | Skip if |
| --- | --- | --- | --- |
| 0 | `suspend_organization_user_last_owner_containment_v1.sql` | `8bce00597357160694937c005177b1f54ce3fd0c1c2faf66b8acaaf5ab559e57` | suspend body already last-owner fail-closed |
| 1 | `get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` | RPC already returns member status from `ou.status` (column present; confirm RPC body before skip) |
| 2 | `restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` | RPC exists |
| 3 | `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` | published table/RPCs exist |
| 4 | `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` | grants already match |

**Order after separate YES:** 0 → 1 → 2 then Appearance 3 → 4. No Staging prerequisite replay.  
WRITER / PUBLISH / visitor-bind / invite email remain **OFF** until separate YES.

### Copy-paste YES token (Bedrift 0–2)

> Production YES V18-Bedrift-0-2: apply items 0–2 in order with exact SHAs above to `qbcqoixhrvhnuwphefvw` only. Skip if identical. Stop on drift. Invite email OFF.

### Copy-paste YES token (Appearance 3–4)

> Production YES V18-Appearance-3-4: apply items 3–4 in order with exact SHAs above to `qbcqoixhrvhnuwphefvw` only. Skip if identical. Stop on drift. WRITER/PUBLISH/visitor-bind remain false.

### Postflight (Bedrift)

1. Suspend last active owner → 409 / `last_owner_protected`
2. Restore suspended member works for authorized admin
3. Team center exposes localized member status
4. Tenant isolation unchanged

### Postflight (Appearance)

1. Published snapshot tables/RPCs exist; draft/published split preserved
2. Public visitor bind still gated OFF
3. No Kompis loader/answer/retrieval/prompt/lifecycle changes

### Rollback

Restore prior function bodies / drop additive published objects only if unused; never delete customer drafts.
