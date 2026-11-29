# Staging E2E fixtures — minimal YES pack V6

Owner already approved Staging E2E scope (Admin + CSP seller, ≤4 materials + 1 category, withdraw after).  
**Do not re-approve that E2E YES.** This pack covers missing Staging **roles + Staging-bound app** only.

Evidence (read-only, 2026-11-29):

| Check | Staging `auedugihkduoaikfusqe` |
|-------|--------------------------------|
| `platform_admins` | **0** |
| `csp_partner_profiles` | **10**, all `status=terminated` |
| Portal-ok statuses | `approved` · `active` · `certified` · `in_academy` |
| `auth.users` | 10 (reuse preferred) |
| Materials count | 0 |

| Check | App / Vercel |
|-------|----------------|
| Shared `NEXT_PUBLIC_SUPABASE_URL` | Restored Production (`qbcqoixhrvhnuwphefvw`) — Agent 1 V6 restore comment on env id `iT4PDlLeRdlUtd6f` |
| Staging Preview overrides | Present **only** for `feat/commercial-revenue-operational-activation-v5` |
| MM UI (#559/#567) on that commercial SHA | **Missing** (`c06ca55a` not ancestor of `6e104e5ce`) |
| MM Preview `feat/marketing-materials-operational-live-v5` | Has MM docs/code path; **no** Staging gitBranch Core overrides → inherits Production |

Agent 4 browser tabs: no Platform Admin / CSP seller sessions.

---

## Exact YES (copy/paste)

```text
YES STAGING E2E FIXTURES marketing-materials V6
Idempotency: marketing-materials-staging-e2e-fixtures-v6
Core: auedugihkduoaikfusqe only (0 Production role writes)
Vercel project: prj_tPgcqwgUAAkGvBy802arVXVYf1fv (team_JX0k4xOSmGQlKDxDaka9U6PL)

A) Staging-bound Preview for MM code
   Branch: feat/marketing-materials-final-activation-v6 @ 2d3c7d7c (or main containing #559+#567)
   Create NEW Preview+gitBranch overrides (do not edit shared Production IDs):
     NEXT_PUBLIC_SUPABASE_URL = https://auedugihkduoaikfusqe.supabase.co
     NEXT_PUBLIC_SUPABASE_ANON_KEY = Staging anon (ref claim auedugihkduoaikfusqe)
     SUPABASE_SERVICE_ROLE_KEY = Staging service_role
     AIPIFY_CORE_ENV = staging
   Redeploy; prove runtime host ref = auedugihkduoaikfusqe
   Agent 1 owns env write; Agent 4 does not mutate secrets.

B) Staging role fixtures (reuse existing Staging auth.users; no Production)
   1) platform_admins: 1 row
      role = super_admin (or platform_support)
      status = active
      auth_user_id = existing Staging auth user (preferred) OR one new Staging-only auth user
   2) csp_partner_profiles: 1 seller with portal-ok status
      Prefer UPDATE one terminated profile → status = approved
      Link auth_user_id to a distinct Staging auth user (seller)
      Must pass _csp_messages_portal_status_ok(status)

C) Sessions for Agent 4
   Owner signs in both accounts on the Staging-bound MM Preview
   Hand Agent 4 two authorized browser sessions (Admin + seller)
   No password paste into chat; no Agent 3 harness identities

D) Materials scope (already owner-approved E2E — not a new YES)
   ≤ 4 test materials (banner/link/file/email) + ≤ 1 category
   Withdraw after test; leave schema; no DROP; no user deletion required
   0 Production writes / 0 Production flag flips in this fixture step

Cleanup after E2E PASS (optional soft reverse):
   Withdraw test materials
   Re-terminate temp CSP status and/or remove temp platform_admins row if created for this pack
   Keep Staging schema/ledgers; keep Production flags false until functional PASS documented
```

## After YES

Agent 4 runs functional Staging E2E (draft → publish → seller favorite/link/download → withdraw + negatives), then flips Production writer/storage flags only if PASS + Agent 1 Production URL proof remains valid.
