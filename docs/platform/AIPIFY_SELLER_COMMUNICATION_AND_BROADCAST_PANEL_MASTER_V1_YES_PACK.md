# YES pack — Seller Communication & Broadcast Panel V1

**Status:** prepared only — do not apply until named owner YES.  
**Agent 3** · Staging project `auedugihkduoaikfusqe` · Production `qbcqoixhrvhnuwphefvw`

## 1) Staging — Global Announcement Center Core (blocks Staging QA)

Production already has `global_announcements` + `get_global_announcement_center` / `record_global_announcement_action`.  
**Staging is missing** the table and RPCs (verified 2026-11-29).

| Item | Value |
|---|---|
| File | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` |
| Env | Staging only first |
| Action | Apply existing migration (not a new file) — no reapply if already present |
| Post-apply QA | `to_regclass('public.global_announcements')` · RPC smoke as platform admin · Announcement Center leaves loading state |

## 2) Additive — partner message folder state (Archive / soft-delete)

| Item | Value |
|---|---|
| Candidate | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` |
| Env | Local disposable PG → Staging → Production |
| Purpose | Per-user archive/trash without deleting counterpart history |
| Until YES | UI folders Archive/Deleted remain honest unavailable |

## 3) Additive — unread count RPC (red bell without full list)

| Item | Value |
|---|---|
| Candidate | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` |
| Env | Staging first |
| Until YES | Partner topbar badge stays `deferred_no_count_rpc` (no invented 0, no full-list fetch) |

## 4) Optional — dual broadcast audience “both”

Requires additive Core audience enum / dual draft. Not shipped. Panel maps Sellers → `growth_partners`, APP customers → `all_customers`; **Both** unavailable.

## Explicitly out of scope without separate YES

SQL apply · grants · seeds · secrets · Production broadcast mass-send · email delivery · Support Notify V3 reapply · Website Kompis freeze · Stripe · DNS · harness user delete
