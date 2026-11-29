# YES pack — Seller Communication Operational Complete V2

**Status:** prepared only — do **not** apply until named owner YES.  
**Agent 3** · Staging `auedugihkduoaikfusqe` · Production `qbcqoixhrvhnuwphefvw`  
**Disposable PG proof:** BLOCKED on this machine (Docker hung / no local Postgres 16). Functional SQL assertions are encoded in candidates + contract tests. Re-run disposable PG apply before Staging YES.

## SHA256 (full)

| File | SHA256 |
|---|---|
| `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` | `a6862ce92425a8e7d2822b788b12941d172fe97647d1360df669e49e30803cea` |
| `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` | `7d596d72bcb82d0932ab89e9d198e04a83257e8d6b22351e58047227aadfbd0e` |
| `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` | `9a33ee148d9f642af86f640ee1912482eeaee1ea36d1064ccfaf7fc5c8bbc606` |
| `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` | `360adfabb9028078cc9744828437042c4a1914198a95f5c5e14a6d85e54d793c` |

Recompute before apply: `shasum -a 256 <file>`.

## Apply order (Staging first)

### 1) Staging-only — Phase 272 Global Announcement Center

| Item | Value |
|---|---|
| File | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` |
| Env | **Staging only** (Production already has table/RPCs — do not reapply) |
| Preflight | `to_regclass('public.global_announcements')` is NULL on Staging |
| Post | RPC smoke `get_global_announcement_center` as platform admin; Announcement Center leaves loading |

### 2) Folder state (Archive / soft-delete / restore)

| Item | Value |
|---|---|
| Candidate | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` |
| Creates | `csp_partner_message_user_state` + `csp_set_partner_message_folder` + `csp_restore_partner_message_folder` |
| RLS | enabled + FORCE; revoke all from public/anon/authenticated on table |
| Grants | execute on folder RPCs → authenticated only |
| Hard delete | **forbidden** — never deletes `csp_partner_messages` |
| Rollback | drop functions; drop table `csp_partner_message_user_state` (message rows untouched) |

### 3) Unread count RPC (red badge)

| Item | Value |
|---|---|
| Candidate | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` |
| Depends on | folder table from step 2 (excludes per-user archive/trash) |
| RPC | `csp_partner_message_unread_count()` |
| Grants | revoke public/anon; grant execute → authenticated |
| Client | `/api/certified-sales-partner/messages/unread-count` + topbar probe (fail-closed; unavailable ≠ 0) |

### 4) Optional separate YES — Begge / Both audience

| Item | Value |
|---|---|
| Candidate | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` |
| Adds | `sellers_and_app_customers` to `global_announcements_audience_check` |
| Until YES | UI keeps Both unavailable; no dual unattended publish bypass |
| Requires | Phase 272 present on target env; fan-out dedupe by recipient identity |

## Negative permission matrix (must pass on disposable PG before Staging)

1. anon → folder/unread RPCs → unauthorized / no execute  
2. authenticated non-partner → `partner_not_found`  
3. suspended partner → `partner_not_active`  
4. partner A cannot set folder on partner B message → denied increment  
5. platform admin noop unread count scope `platform_admin_noop`  
6. no hard delete of counterpart history after trash  

## Explicitly out of scope without separate YES

SQL apply · grants · seeds · secrets · Production mass-broadcast · email delivery · Support Notify V3 reapply · Website Kompis freeze · Stripe · DNS · new seller accounts · harness user delete

## Owner QA after UnoNight Sales Partner purchase

Admin → seller message (persist, unread, red badge, thread) → mark read → reply → admin alert; archive/trash/restore; broadcast each audience + dedupe; IDOR/anon/terminated denial. No Production test messages without separate YES.
