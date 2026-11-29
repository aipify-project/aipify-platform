# Staging commercial test account — YES Package V8

**APPLY_BLOCKED_UNTIL_OWNER_YES — PREPARED_ONLY**  
**Environment:** Staging Core `auedugihkduoaikfusqe` + Preview branch `feat/commercial-revenue-operational-activation-v5` only  
**No Production changes. No Production customer data copy. No auth bypass. No pre-activated Sales Partner license.**

Purpose: reusable ordinary customer account for Sandbox payment E2E and future function tests.

---

## Staging baseline (read-only, 2026-11-29)

| Check | Result |
|-------|--------|
| `auth.users` | 10 (unrelated / unprovisioned for APP) |
| `public.users` | **0** |
| `organization_users` | **0** |
| `complete_aipify_workspace_registration` | **ABSENT** |
| `get_two_factor_status` / TOTP tables | **ABSENT** |
| `sales_partner_program_licenses` | **0** |
| Preview already Staging-bound | YES (branch-scoped Supabase URL + `DATABASE_URL`) |
| `TOTP_ENCRYPTION_KEY` on Preview branch | **NOT set** (required for Authenticator enroll) |

Ordinary `/register` cannot complete APP org/customer linkage until foundation SQL is applied.

---

## Named approvals (sign as one block or separately)

### 1) `YES_STAGING_COMMERCIAL_TEST_ACCOUNT_SQL`

```text
YES_STAGING_COMMERCIAL_TEST_ACCOUNT_SQL
Apply in order on auedugihkduoaikfusqe ONLY:

1) docs/platform/sql-candidates/staging_two_factor_authentication_system_v1.sql
   SHA-256 345f332c26f82b9b67b50af9d138351c5a1fba1a7bf66df73c16c314b4932be5

2) docs/platform/sql-candidates/staging_commercial_customer_test_account_foundation_v1.sql
   SHA-256 235a63f8c7e9c26f822b58135e1ec851d362a02b0636959ead2f2c492a350958

No Production. No Staging re-apply of V6 commerce SQL.
No Sales Partner license seed. No auth.users insert in SQL.
```

### 2) `YES_STAGING_PREVIEW_TOTP_ENCRYPTION_KEY`

```text
YES_STAGING_PREVIEW_TOTP_ENCRYPTION_KEY
On Vercel project aipify-platform, Preview + gitBranch
feat/commercial-revenue-operational-activation-v5 ONLY:
  Set TOTP_ENCRYPTION_KEY = openssl rand -base64 32
  (owner generates; do not paste key into chat)
Redeploy Preview. No Production env change.
```

### 3) `YES_STAGING_OWNER_REGISTER_COMMERCIAL_TEST_ACCOUNT`

```text
YES_STAGING_OWNER_REGISTER_COMMERCIAL_TEST_ACCOUNT
After SQL + TOTP key PASS, owner creates ONE Staging account via ordinary UI:

Preview:
https://aipify-platform-git-feat-co-43c45b-unonight-platform-s-projects.vercel.app/register

Rules:
- Business email (not free mailbox domains) under owner control
- Owner chooses password in the form (never send password to agents/chat)
- Complete registration wizard → workspace registration RPC
- Enroll Authenticator at /auth/two-factor/enroll (or post-login gate)
- Confirm APP opens (/app) and store/catalog reachable
- Confirm NO Sales Partner commercial license before purchase test
- Account is reusable for future Staging function tests
```

---

## Owner runbook (after YES)

1. Agent/owner applies SQL 1 then 2 on Staging; verify:
   - `complete_aipify_workspace_registration(jsonb)` present  
   - `get_two_factor_status(text)` present  
2. Owner sets Preview `TOTP_ENCRYPTION_KEY`; redeploy.  
3. Owner registers on Preview `/register` (password chosen privately).  
4. If email confirmation is required by Staging Auth settings, confirm via mailbox.  
5. Owner enrolls Authenticator (TOTP); save recovery codes privately.  
6. Login → APP + product store; `sp_license_absent=true`.  
7. Proceed with already-approved Sandbox Starter payment E2E.

## Password / secret policy

- Password: established only by owner in ordinary signup UI (or Auth password reset).  
- Never write passwords, TOTP secrets, recovery codes, or session cookies into RESULT/chat.  
- Reuse: same Staging account email for future tests; do not recreate unless revoked.

## Rollback / containment

- Soft: disable/suspend `organization_users.status` for the test user; keep schema.  
- Do not DROP 2FA/registration functions after E2E if still needed for reuse.  
- Never delete Production users. Never copy Production rows into Staging.

## Explicit non-goals

- No Production SQL/env  
- No manual Sales Partner license  
- No auth bypass / cookie injection  
- No mass fixtures  
