# SQL RESULT — Seller Communication V2 Staging Owner YES

**Date:** 2026-11-29  
**Agent 3**  
**Target:** Staging `auedugihkduoaikfusqe` only  
**Production `qbcqoixhrvhnuwphefvw`:** unchanged (verified before/after)

## Owner YES scope executed

Order **A → B → C → D**. All SHA-256 matched. Stop-on-error. No reapply of existing objects. No new test users, no manual seller activation, no mass-send, no email.

| Step | File | SHA-256 | Staging status |
|---|---|---|---|
| A | `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql` | `360adfabb9028078cc9744828437042c4a1914198a95f5c5e14a6d85e54d793c` | **APPLIED** (was missing) |
| B | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` | `a6862ce92425a8e7d2822b788b12941d172fe97647d1360df669e49e30803cea` | **APPLIED** |
| C | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` | `7d596d72bcb82d0932ab89e9d198e04a83257e8d6b22351e58047227aadfbd0e` | **APPLIED** |
| D | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` | `9a33ee148d9f642af86f640ee1912482eeaee1ea36d1064ccfaf7fc5c8bbc606` | **APPLIED** (separate YES honored) |

Ledger markers recorded in Staging `supabase_migrations.schema_migrations` (no DDL re-run):  
`20261459000000`, `20261990000001` (B), `20261990000002` (C), `20261990000003` (D).

## Preflight (Staging)

- `global_announcements` / `get_global_announcement_center(jsonb)`: **absent** → A required  
- `csp_partner_messages`, `_csp_messages_partner_for_auth`, `_csp_messages_portal_status_ok`, `is_platform_admin`: **present**  
- Folder table / unread RPC: **absent** → B then C  
- Audience CHECK lacked `sellers_and_app_customers` → D  

## Post-proof (Staging)

| Object | Result |
|---|---|
| `public.global_announcements` | present · RLS on · no direct anon/auth table privs |
| `get_global_announcement_center(jsonb)` | present · security definer · unauth → `Not authorized` |
| `record_global_announcement_action(jsonb)` | present |
| `csp_partner_message_user_state` | present · RLS + FORCE · no direct anon/auth table privs |
| `csp_set_partner_message_folder` / `csp_restore_partner_message_folder` | present · auth EXECUTE only · unauth → `{found:false,error:unauthorized}` |
| `csp_partner_message_unread_count()` | present · auth EXECUTE only · unauth → unauthorized JSON |
| Audience CHECK | includes `sellers_and_app_customers` |
| Hard delete of `csp_partner_messages` in B/C bodies | **none** |

## Functional verification status

| Check | Status |
|---|---|
| Kunngjøringssenter Core objects | **PASS** (objects + unauth denial) |
| Mottakergrupper Selgere / APP-kunder | **Core ready** (`growth_partners` / `all_customers`) |
| Begge (`sellers_and_app_customers`) | **Core CHECK ready**; APP UI still fail-closed on Both until code maps + dedupe (no mass-send this run) |
| Arkiv / papirkurv RPCs | **PASS** (objects + grants + unauth denial) |
| Rød bjelle unread RPC | **PASS** (object + grants + unauth denial) |
| Tenant isolation / RLS / grants / IDOR | **PASS** for RPC/table grants + unauth; authenticated partner IDOR **BLOCKED** (no authorized Staging sessions) |
| Ingen hard delete | **PASS** |
| Ingen duplikatlevering / masseutsendelse | **PASS** (ingen send utført) |
| Authenticated E2E (message + badge both ways) | **BLOCKED** — no authorized Staging sessions; no new users/activation |
| **COMPLETE** | **NO** — requires authenticated functional E2E |

## Production guard

Before and after apply: Production had GACC; **no** folder table; **no** unread RPC; audience CHECK **without** `sellers_and_app_customers`. Unchanged after Staging apply.
