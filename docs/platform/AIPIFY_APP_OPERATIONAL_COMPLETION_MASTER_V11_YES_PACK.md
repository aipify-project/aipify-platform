# AGENT 2 — APP Operational Completion Master V11 — Consolidated YES pack

**Status:** APPROVAL_READY · **Agent 2 does not apply**  
**Repo baseline at pack authorship:** verify `origin/main` before any apply  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`

This pack consolidates remaining activation items that ordinary APP code cannot finish alone. Ledger SKIP unless owner pastes the exact YES line.

---

## Already LIVE / SKIP (do not reapply)

| Item | Evidence |
| --- | --- |
| V10 APP polish (#604) | merge `5cfa65624aa8a8d1704a9fab5d6c3cc791000f52` |
| Team invite prepare (no email) | `invite_employee` + setup_link · `TEAM_INVITE_DELIVERY_CONNECTED=false` |
| Four installation support modes + handoff RPCs | `create_app_portal_installation_handoff` · handoff-runtime-v4 tests |
| Stripe/Canva catalog hide | `CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS` |
| Extra-website purchase CTA | fail-closed · Agent 1 quote authority |
| Appearance writer/publish kill-switches | `WRITER_LIVE=false` · `PUBLISH_LIVE=false` |
| Support APP reply / reopen routes | Core RPC live · APP UI reopen-before-reply |
| Public Kompis chain freeze | unchanged · no rebaseline |

---

## APPLY candidates (exact order)

### 1) Bedrift — team member status SQL

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql` |
| SHA256 | `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` |
| Env | Staging first |
| Depends | `organization_users`, existing EXECUTE |
| Risk | Low — replace function body |
| Rollback | Restore body from `20261936000000_app_production_experience_consistency_v1.sql` |
| Postflight | Suspend → Team list shows suspended |

**YES:** Staging YES: apply `get_customer_team_center_member_status_v1.sql` SHA256 `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` to `auedugihkduoaikfusqe` only. No Production. No invite email.

### 2) Bedrift — restore user SQL

| | |
| --- | --- |
| File | `docs/platform/sql-candidates/restore_organization_user_v1.sql` |
| SHA256 | `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` |
| Env | Staging after §1 PASS |
| Depends | `organization_users`, IRP helpers |
| Risk | Low — additive RPC |
| Rollback | `DROP FUNCTION public.restore_organization_user(uuid)` |
| APP | `POST /api/app/team/action` action=`restore` (fail-closed until applied) |

**YES:** Staging YES: apply `restore_organization_user_v1.sql` SHA256 `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` to `auedugihkduoaikfusqe` only after member-status SQL PASS.

### 3) Appearance published snapshot (schema → grants)

| Step | File | SHA256 |
| --- | --- | --- |
| Schema | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| Grants | `docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

See `AIPIFY_APPEARANCE_PUBLISHED_SNAPSHOT_YES_PACKET_V2.md`.  
`PUBLISH_LIVE` / visitor bind remain **separate** named YES. Do not open public-chain freeze here.

### 4) Invite email via shared Core outbox (Agent 4)

| | |
| --- | --- |
| Gate | `TEAM_INVITE_DELIVERY_CONNECTED=false` |
| Persistence without email | LIVE |
| Owner | Agent 4 white-label transport · Product of Aipify footer |

**YES:** Invite email YES: connect shared Agent 4 white-label transport for Bedrift `employee_invitation` only, Staging first, disposable addresses, no Production mass-send.

### 5) Visitor FAQ isolation — Core SQL (not public-chain TS)

| | |
| --- | --- |
| Status | `wholeChainIsolation=partial` · `coreVisitorIsolation=live_exact_one_null` |
| Preferred | SQL-only change to `search_tenant_public_visitor_knowledge` |
| Doc | `lib/website-kompis-visitor-faq-isolation/controlled-reopen-request.ts` |
| Freeze | Prefer **no** frozen TS edit |

**YES:** Named Website Kompis Public Chain / Core SQL authorization required before any RPC body change. Agent 2 does not apply.

### 6) Extra-website checkout (Agent 1)

| | |
| --- | --- |
| APP | Fail-closed · 50% badge · URL validation LIVE |
| Blocker | Agent 1 quote + `purchaseCtaAllowed` |

**YES:** Agent 1 commercial contract only — no Agent 2 checkout.

### 7) Appearance WRITER_LIVE / PUBLISH_LIVE / visitor bind

| | |
| --- | --- |
| Flags | remain `false` until exact YES |
| Packet | `AIPIFY_APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET_V9.md` |

---

## Forbidden without separate YES

SQL apply · grants beyond candidates · secrets/OAuth · payment activation · email send · public-chain freeze edits · Staging login / new auth users · Production testwrites · merge #584 · overwrite Agent 1/3/4 streams

---

## Owner next actions (exact)

1. Paste YES for §1 Staging member-status SQL  
2. Paste YES for §2 restore SQL after §1 PASS  
3. Decide Appearance snapshot §3 vs visitor-bind freeze order  
4. Agent 4 invite email YES when outbox ready  
5. Agent 1 checkout YES when payment chain verified  
6. Authenticated ordinary APP E2E when owner authorizes a session (no new Staging users in this job)
