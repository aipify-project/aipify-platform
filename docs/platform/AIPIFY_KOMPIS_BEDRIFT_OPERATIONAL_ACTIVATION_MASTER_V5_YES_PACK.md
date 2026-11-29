# Kompis Bedrift Operational Activation Master V5 — Exact YES pack

**Status:** APPROVAL_READY · **no apply by Agent 2**  
**Repo tip at pack authorship:** verify `origin/main` before apply  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`

Apply only named items. Order matters for Appearance (schema → grants → separate public-chain bind).

---

## Already LIVE (do not reapply)

| Item | Evidence |
| --- | --- |
| Appearance writer schema/grants (prior V1) | Production ledgers · writer LIVE · kill-switch false |
| Team role / suspend RPCs | `update_organization_user_role` · `suspend_organization_user` |
| Meetings actions API | `#572` `create_app_portal_meeting_action` |
| Invite prepare (no email) | `invite_employee` + setup_link |

---

## 1) Team member status SQL

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql` |
| SHA256 | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` |
| Effect | `get_customer_team_center` reads `organization_users.status/role` |
| Depends | `organization_users`, existing EXECUTE grant |
| RLS | security definer · no new table grants |
| Risk | Low — replace function body only |
| Rollback | Restore body from `20261936000000_app_production_experience_consistency_v1.sql` |
| Local PG | PASS (suspended visible) |
| Post-apply QA | Suspend user → Team list shows suspended · restore candidate next |

**Copy-paste YES:**  
> Staging YES: apply `get_customer_team_center_member_status_v1.sql` SHA256 `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` to `auedugihkduoaikfusqe` only. No Production. No invite email.

---

## 2) Restore / reopen user SQL

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/restore_organization_user_v1.sql` |
| SHA256 | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` |
| Effect | `restore_organization_user(uuid)` → status `active` |
| Depends | `organization_users`, IRP helpers |
| Risk | Low — additive RPC |
| Rollback | `DROP FUNCTION public.restore_organization_user(uuid)` |
| Local PG | PASS |
| APP wiring | `POST /api/app/team/action` action=`restore` (fail-closed until applied) |

**Copy-paste YES:**  
> Staging YES: apply `restore_organization_user_v1.sql` SHA256 `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` to `auedugihkduoaikfusqe` only after member-status SQL PASS.

---

## 3) Appearance published snapshot

| Step | File | SHA256 |
| --- | --- | --- |
| Schema | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| Grants | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

See `AIPIFY_APPEARANCE_PUBLISHED_SNAPSHOT_YES_PACKET_V2.md`.  
`PUBLISH_LIVE=false` until applied + activation. Public-chain bind is a **separate** named YES.

---

## 4) Invite email transport

| | |
| --- | --- |
| Gate | `TEAM_INVITE_DELIVERY_CONNECTED=false` · `BEDRIFT_SYSTEM_EMAIL_DELIVERY_CONNECTED=false` |
| Persistence (no email) | LIVE via `invite_employee` (14-day expiry, cancel, setup_link, seat gate) |
| Accept | setup_link token · Core accept beyond setup remains incomplete |
| Email owner | Agent 4 shared white-label · Product of Aipify footer · no PII in tracking URLs |
| Resend | BLOCKED until email YES (cancel+re-prepare allowed without send) |

**Copy-paste YES:**  
> Invite email YES: connect shared Agent 4 white-label transport for Bedrift `employee_invitation` only, Staging first, disposable addresses, no Production mass-send. Delivery remains OFF until this YES.

---

## 5) Staging session fixtures

Authoritative pack: `AIPIFY_KOMPIS_BEDRIFT_STAGING_SESSION_FIXTURE_YES_PACK_V3.md`  
Target: `auedugihkduoaikfusqe` only · never Production.

---

## Forbidden without separate YES

SQL apply · grants beyond candidates · secrets · invite email send · checkout/provision/presence · Production testwrites · public-chain freeze edits · new auth users outside fixture pack · DNS
