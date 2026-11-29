# Production SQL YES-pakke — Seller Communication V2

**Status:** forberedt — **ingen apply** uten separat eier-YES.  
**Target Production:** `qbcqoixhrvhnuwphefvw`  
**Prerequisite:** Staging `auedugihkduoaikfusqe` A→B→C→D applied 2026-11-29 (see Staging SQL RESULT).

Phase 272 GACC already exists on Production — **do not reapply A**.

## SHA-256 (full)

| # | Fil | SHA-256 | Production action |
|---|---|---|---|
| A | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` | `360adfabb9028078cc9744828437042c4a1914198a95f5c5e14a6d85e54d793c` | **SKIP** — already present |
| B | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` | `a6862ce92425a8e7d2822b788b12941d172fe97647d1360df669e49e30803cea` | Apply after YES |
| C | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` | `7d596d72bcb82d0932ab89e9d198e04a83257e8d6b22351e58047227aadfbd0e` | Apply after B |
| D | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` | `9a33ee148d9f642af86f640ee1912482eeaee1ea36d1064ccfaf7fc5c8bbc606` | Optional separate YES |

## Preflight required before Production YES

1. Confirm project ref = `qbcqoixhrvhnuwphefvw` (not Staging).  
2. Recompute SHA-256; abort on mismatch.  
3. `to_regclass('public.global_announcements')` **not null** (A skip).  
4. `to_regclass('public.csp_partner_message_user_state')` **null** before B.  
5. `to_regprocedure('public.csp_partner_message_unread_count()')` **null** before C.  
6. Audience CHECK lacks `sellers_and_app_customers` before D.  
7. Deps: `csp_partner_messages`, `_csp_messages_partner_for_auth(uuid)`, `_csp_messages_portal_status_ok(text)`, `is_platform_admin()`.

## Apply order (Production)

**B → C** (required for folder + red badge).  
**D** only with explicit Production YES for Begge (Staging already has D).

## Grants / safety (same as Staging)

- Folder table: RLS + FORCE; revoke all direct table access from public/anon/authenticated.  
- Folder + unread RPCs: revoke public/anon; grant execute → authenticated.  
- No hard delete of `csp_partner_messages`.  
- No email, no mass-broadcast, no new users, no manual seller activation.

## Post-apply Production verification

- Unauth unread/folder → unauthorized.  
- Platform admin GACC still works (A unchanged).  
- Authenticated E2E when authorized sessions exist (not part of SQL YES alone).  
- Both UI remains gated until APP maps `both` → `sellers_and_app_customers` with dedupe.

## Out of scope

Staging reapply · A reapply on Production · seeds · secrets · Support Notify V3 · Website Kompis freeze · Stripe · DNS · email delivery
