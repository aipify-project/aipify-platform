# AGENT 2 — APP CORE ACTIVATION MASTER V12 — RESULT

Status: **LIVE** for ordinary APP fail-closed wiring. **Not COMPLETE.** Staging Bedrift SQL **not applied** (prerequisite mismatch). Authenticated E2E **blocked**.

Code PR: https://github.com/aipify-project/aipify-platform/pull/618 **MERGED** `c9afcf1bb0156700eb5a3fee51a9d38998ade0fc`  
Baseline `origin/main` at start: `64c20a4378452c3b9377677c9df1d02af7fcb6d6` (#615 V11 RESULT)  
V11 code merge: `6d985525175112ffde456293f0a210903699f9d0` (#611)  
Production tip (includes #618 + Agent 3 #616): `16d605cae5c494a96603f10cf9eea7bfb5ab74c2`

## Production READY (tip includes V12)

| Project | Deploy ID | Alias | SHA |
| --- | --- | --- | --- |
| aipify-platform | `dpl_Bw8AVX84RDu8bSKBjtw9LSeLxJXb` | app.aipify.ai | `16d605cae` |
| aipify-platform-iz5z | `dpl_59G3anJrnU9B4ZSPeeC4NXMqp3Se` | aipify.ai / www.aipify.ai | `16d605cae` |

Repo: `aipify-project/aipify-platform` verified.

## A — Bedrift Staging SQL — STOPPED (mismatch)

Owner YES named:

1. `get_customer_team_center_member_status_v1.sql` SHA256 `0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857` → `auedugihkduoaikfusqe` only  
2. `restore_organization_user_v1.sql` SHA256 `ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91` after §1 PASS  

**SHA preflight:** PASS (files unchanged).

**Inspect `auedugihkduoaikfusqe` (aipify-core-staging ACTIVE_HEALTHY):**

Present: `organization_users` (incl. `status`) · `users` · `customers` · `has_organization_permission(text)` · `_presence_tenant_for_auth()` · appearance draft `website_kompis_appearance_settings` + get/upsert RPCs

**Missing (block §1):** `get_customer_team_center()` · `_app_is_non_production_identity` · `team_invitations` · `suspend_organization_user` · `update_organization_user_role`

**Missing (block §2):** `_irp_require_permission` · `_mta_require_organization` · `_irp_log_identity_event` · `restore_organization_user` (expected)

**No SQL executed.** No Production SQL. No invite email. No DROP. No new users. No Staging login.

**Production `qbcqoixhrvhnuwphefvw` (read-only):** `get_customer_team_center` LIVE with hardcoded `status: 'active'` · `suspend_organization_user` / `update_organization_user_role` LIVE · `_irp_require_permission(text, uuid default null)` and `_mta_require_organization(uuid default null)` **would match** restore candidate call shape · `restore_organization_user` **absent** · `team_invitations` present.

Unauthorized access: APP `POST /api/app/team/action` remains 401 without session and 403 without `users.update`. Restore without Core RPC now returns stable `restore_unavailable` **503** (no SQL text in UI).

## B — Appearance

Draft schema LIVE on Staging (`website_kompis_appearance_settings`). Published table **null**. Snapshot candidates **not applied** (Bedrift YES does not cover them).

| File | SHA256 |
| --- | --- |
| `website_kompis_appearance_published_snapshot_v1.sql` | `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` |
| `website_kompis_appearance_published_snapshot_grants_v1.sql` | `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0` |

`WRITER_LIVE=false` · `PUBLISH_LIVE=false` · public-chain freeze untouched.

**Exact next YES (not this job):**  
> Staging YES: apply `website_kompis_appearance_published_snapshot_v1.sql` SHA256 `9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a` to `auedugihkduoaikfusqe` only. No grants. No Production. No freeze.

Then grants SHA `2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0`. Visitor bind remains `AIPIFY_APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET_V9.md`.

## C — Integrations

Four methods + handoff RPC remain LIVE. Test/remove/activate routes call Core (`test_app_portal_integration_connection`, `remove_app_portal_integration_connection`). Stripe/Canva stay hidden. No OAuth/secrets YES. No fake connected.

## D — Multi-website

Purchase CTA still fail-closed (`purchaseCtaAllowed=false`). Site-scope APP from V11 unchanged. Visitor isolation policy tests: untrusted / no site / wrong site fail closed. Public-chain **not** edited. Core SQL for `search_tenant_public_visitor_knowledge` still awaiting named freeze/SQL YES (`controlled-reopen-request.ts`).

## E — Security / Support

No auth/2FA bypass. Attachments remain hidden. Invite email OFF (`TEAM_INVITE_DELIVERY_CONNECTED=false`). Agent 3/4 streams not overwritten.

## Tests

- `lib/app-portal/team/bedrift-staging-activation-preflight.test.ts`
- `lib/app-portal/core-activation-v12.test.ts`
- catalog-visibility · handoff-runtime-v4 · extra-site purchase fail-closed

## Skill

| Label | Value |
| --- | --- |
| CODE_READY | YES |
| INTEGRATION_READY | PARTIAL (APP fail-closed; Staging Core identity gap) |
| LIVE | YES ordinary APP (after this PR Production READY) |
| OPERATIONAL | NO Bedrift restore/status on Staging |
| E2E_VERIFIED | NO |
| COMPLETE | NO |

## Owner next (exact order)

1. Sync Staging Core identity/team baseline to Production (`get_customer_team_center`, `_app_is_non_production_identity`, `team_invitations`, suspend/role RPCs, IRP/MTA helpers) — **separate prerequisite YES**, not the two candidates.  
2. Re-issue the same two Staging YES lines after deps PASS (SHAs unchanged).  
3. Production Bedrift SQL YES after Staging proof.  
4. Appearance snapshot YES (copy-paste above) → grants → separate freeze bind.  
5. Agent 1 checkout · Agent 4 invite email · Agent 3 support Core.  
6. Authorized existing APP session for E2E (no new Staging users).

STOP after RESULT. No duplicate generic YES pack.
