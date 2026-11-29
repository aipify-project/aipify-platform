# Samlet Production-aktivering — Seller Communication V3

**Status:** forberedt — **ingen apply** uten separat eier-YES.  
**Production:** `qbcqoixhrvhnuwphefvw`  
**Staging evidence:** A–F present on `auedugihkduoaikfusqe` (A–D prior; E–F 2026-11-29).

## SHA-256 (full)

| # | Fil | SHA-256 | Production |
|---|---|---|---|
| A | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` | `360adfabb9028078cc9744828437042c4a1914198a95f5c5e14a6d85e54d793c` | **SKIP** — already installed |
| B | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` | `a6862ce92425a8e7d2822b788b12941d172fe97647d1360df669e49e30803cea` | Apply |
| C | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` | `7d596d72bcb82d0932ab89e9d198e04a83257e8d6b22351e58047227aadfbd0e` | Apply after B |
| D | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` | `9a33ee148d9f642af86f640ee1912482eeaee1ea36d1064ccfaf7fc5c8bbc606` | Apply (Begge CHECK) |
| E | `docs/platform/sql-candidates/csp_partner_message_list_folder_filter_v1.sql` | `514193646330c800693813743881b1fecf5eef094d4492eadbcdf2df85b34d4e` | Apply after B |
| F | `docs/platform/sql-candidates/csp_platform_partner_message_unread_count_v1.sql` | `189598f97db10b917beac94915a65bdcd87d04bfd0d90b1ce912f057f23d81c7` | Apply |

## Order

**B → C → D → E → F**  
Do **not** reinstall A.

## Production preflight baseline (read-only 2026-11-29)

- `global_announcements` present (A already done)  
- `csp_partner_message_user_state` **null**  
- partner unread / list 3-arg / platform unread **null**  
- audience CHECK **without** `sellers_and_app_customers`  

## Grants / safety

- Folder table: RLS + FORCE; revoke all direct table access  
- RPCs: revoke public/anon; grant execute → authenticated  
- No hard delete of `csp_partner_messages`  
- Email transport stays closed  
- No mass-broadcast, no new users, no Support Notify V3, no freeze/DNS/secrets/Stripe  

## Post-apply Production verification

1. Unauth → unauthorized on list/folder/unread RPCs  
2. Platform admin platform-unread returns proven count (not invented on failure)  
3. Folder filter archive/trash/restore with authorized admin + partner sessions  
4. Begge publish uses single `sellers_and_app_customers` (no dual publish)  
5. Authenticated E2E when sessions exist  

## Rollback / containment

- Drop F, then E overloads carefully; drop C; drop B table only if unused; restore D CHECK without both; never delete message history  

## Out of scope without new YES

SQL apply · email send · mass-send · new test users · manual seller activation · Staging reapply of A–F  
