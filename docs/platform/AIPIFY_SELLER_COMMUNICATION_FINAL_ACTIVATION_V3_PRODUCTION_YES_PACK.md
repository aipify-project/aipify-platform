# Production YES-pakke — Seller Communication Final Activation V3

**Status:** forberedt — **ingen apply** uten separat eier-YES.  
**Production:** `qbcqoixhrvhnuwphefvw`  
**Staging evidence:** `auedugihkduoaikfusqe` A–D applied (GACC, folder, partner unread, both audience). Platform unread + list-folder filter **not** on Staging yet.

## SHA-256 (full)

| # | Fil | SHA-256 | Action |
|---|---|---|---|
| A | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` | `360adfabb9028078cc9744828437042c4a1914198a95f5c5e14a6d85e54d793c` | **SKIP** (already on Production) |
| B | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` | `a6862ce92425a8e7d2822b788b12941d172fe97647d1360df669e49e30803cea` | Apply |
| C | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` | `7d596d72bcb82d0932ab89e9d198e04a83257e8d6b22351e58047227aadfbd0e` | Apply after B |
| D | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` | `9a33ee148d9f642af86f640ee1912482eeaee1ea36d1064ccfaf7fc5c8bbc606` | Separate YES |
| E | `docs/platform/sql-candidates/csp_partner_message_list_folder_filter_v1.sql` | `514193646330c800693813743881b1fecf5eef094d4492eadbcdf2df85b34d4e` | Apply after B (Staging+Prod) |
| F | `docs/platform/sql-candidates/csp_platform_partner_message_unread_count_v1.sql` | `189598f97db10b917beac94915a65bdcd87d04bfd0d90b1ce912f057f23d81c7` | Apply (Staging+Prod) |

## Recommended order after YES

**Production:** B → C → E → F; **D** only with explicit Begge YES.  
**Staging additive (same YES or follow-up):** E → F (A–D already present — do not reapply).

## Preflight (Production read-only baseline 2026-11-29)

- `global_announcements` present  
- `csp_partner_message_user_state` **null**  
- `csp_partner_message_unread_count` **null**  
- `csp_platform_partner_message_unread_count` **null**  
- audience CHECK **without** `sellers_and_app_customers`  

## Grants / safety

- Folder table: RLS + FORCE; revoke all direct table access  
- Folder / unread / platform unread RPCs: revoke public/anon; grant execute → authenticated  
- No hard delete of `csp_partner_messages`  
- No email send, no mass-broadcast, no new users, no Support Notify V3, no freeze/DNS/secrets/Stripe  

## Rollback / containment

- Drop F / E functions; drop B table only after confirming no dependents; never delete message rows  
- D: restore prior audience CHECK without `sellers_and_app_customers`  

## Blockers until YES

- Production folder + partner red badge Core  
- Platform admin red badge count RPC (F)  
- Archive/trash **list** filter (E) — set/restore APIs already shipped fail-closed  
- Authenticated E2E (sessions)  
