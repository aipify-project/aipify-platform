# AGENT 2 — V19 Production Core YES pack (consolidated)

**Status:** APPROVAL_READY · **this work order is NOT SQL approval**  
**Target:** Production `qbcqoixhrvhnuwphefvw` only  
**Do not replay:** V17-F1 (APPLIED) · Staging Bedrift prerequisite · Agent 3 alternate org-bind SQL

---

## Ownership map

| Concern | Owner |
| --- | --- |
| APP feedback UX / history display | Agent 2 |
| VOC Core reply schema + Platform inbox/reply/notification | Agent 3 |
| Payments / store / invoice PDF / entitlement write | Agent 1 |
| Seller portal experience | Agent 4 |
| Bedrift Team / Appearance APP UX | Agent 2 |
| Appearance WRITER/PUBLISH/visitor-bind flips | Owner YES only |

---

## Ledger (read-only 2026-11-29 V19)

| Check | Production |
| --- | --- |
| F1 `submit_voc_feedback` → `_app_resolve_customer_tenant_for_auth` | **APPLIED** — do not reapply |
| `voc_feedback_submissions` rows | **0** (no authorized E2E write yet) |
| `admin_reply_*` columns | **absent** |
| `organization_users.status` | present |
| last-owner suspend containment | **absent** |
| `restore_organization_user` | **absent** |
| appearance published snapshot | **absent** |
| WRITER / PUBLISH / visitor-bind | **false** |

---

## A — Feedback reply (Agent 3 owns apply)

**Do not apply competing thin V18-F2 and Agent 3 V16 together.** Prefer Agent 3’s fuller candidate (includes `record_voc_feedback_action` `admin_reply`).

| # | File | Full SHA256 | Status |
| --- | --- | --- | --- |
| **V19-F2 / Agent3-V16** | `docs/sql-candidates/YES_REQUIRED_voc_feedback_admin_reply_v16.sql` | `8878a263aeede87af3274a425231d4c0c8c861f71239e75cd7fab68e69830c2a` | NOT APPLIED · Agent 3 |
| Reference only | `docs/platform/sql-candidates/voc_feedback_admin_reply_text_v1.sql` | `3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2` | Superseded by Agent 3 file above — **do not apply both** |
| F1 | `docs/platform/sql-candidates/submit_voc_feedback_company_id_alignment_v1.sql` | `7e789faa9b10bcca51f844a04aff70815f971c2cc6d3b8b89eb4117eb7c05171` | **APPLIED** |

### Copy-paste YES token (reply)

> Production YES V19-F2 Agent3: apply `YES_REQUIRED_voc_feedback_admin_reply_v16.sql` SHA256 `8878a263aeede87af3274a425231d4c0c8c861f71239e75cd7fab68e69830c2a` to `qbcqoixhrvhnuwphefvw` only. Skip if `admin_reply_text` exists. Stop on drift. No email transport. Do not also apply V18 thin reply candidate.

### Postflight

1. Columns `admin_reply_text` / `admin_replied_at` / `admin_replied_by` exist  
2. `record_voc_feedback_action` accepts `admin_reply`  
3. `get_customer_voc_feedback_history` / `_voc273_build_feedback_row` expose reply fields  
4. APP history shows reply for submitting customer only; cross-tenant denied  
5. Email remains OFF  

### Owner-driven E2E (bounded — Agent 2 does not write Production)

1. Sign in as existing authorized customer on `app.aipify.ai`  
2. Open Share feedback → submit once (title + description)  
3. Refresh → history shows same id/status  
4. Platform Feedback Center receives same id/company  
5. After F2 YES: admin replies → customer sees reply (one notification when transport YES)  
6. Other tenant cannot open the row  

---

## B — Bedrift / Appearance (unchanged SHAs)

| # | File | Full SHA256 |
| --- | --- | --- |
| 0 | `docs/platform/sql-candidates/suspend_organization_user_last_owner_containment_v1.sql` | `8bce00597357160694937c005177b1f54ce3fd0c1c2faf66b8acaaf5ab559e57` |
| 1 | `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql` | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` |
| 2 | `docs/platform/sql-candidates/restore_organization_user_v1.sql` | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` |
| 3 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| 4 | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

**Order:** 0→1→2 then 3→4. Skip item 1 body only after confirming RPC already returns `ou.status` semantics. Invite email OFF. WRITER/PUBLISH/visitor-bind remain false until separate YES.

### Copy-paste YES tokens

> Production YES V19-Bedrift-0-2: apply items 0–2 exact SHAs above to `qbcqoixhrvhnuwphefvw` only. Skip if identical. Stop on drift. Invite email OFF.

> Production YES V19-Appearance-3-4: apply items 3–4 exact SHAs above to `qbcqoixhrvhnuwphefvw` only. Skip if identical. Stop on drift. WRITER/PUBLISH/visitor-bind remain false.

### Rollback

Restore prior function bodies; drop unused published objects only if unused; never delete drafts.

---

## C — Not in this pack

WRITER/PUBLISH/visitor-bind activation · invite email transport · system email send · Production testwrites · economic actions · skills/table deletion · #584
