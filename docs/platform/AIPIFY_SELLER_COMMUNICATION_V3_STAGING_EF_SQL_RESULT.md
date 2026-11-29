# SQL RESULT — Seller Communication V3 Staging E→F Owner YES

**Date:** 2026-11-29  
**Agent 3**  
**Target:** Staging `auedugihkduoaikfusqe` only  
**Production `qbcqoixhrvhnuwphefvw`:** unchanged (verified before/after)

## Applied (exact YES)

| Step | File | SHA-256 | Status |
|---|---|---|---|
| E | `docs/platform/sql-candidates/csp_partner_message_list_folder_filter_v1.sql` | `514193646330c800693813743881b1fecf5eef094d4492eadbcdf2df85b34d4e` | **APPLIED** |
| F | `docs/platform/sql-candidates/csp_platform_partner_message_unread_count_v1.sql` | `189598f97db10b917beac94915a65bdcd87d04bfd0d90b1ce912f057f23d81c7` | **APPLIED** |

A–D already present — **not reapplied**.

Ledger markers: `20261990000004` (E), `20261990000005` (F).

## Preflight (Staging)

- Deps present: `csp_partner_messages`, `csp_partner_message_user_state`, partner auth helpers, `is_platform_admin`, 2-arg list, set/restore folder, partner unread  
- Missing before apply: 3-arg list folder filter · platform unread RPC  

## Post-proof

| Check | Result |
|---|---|
| `csp_list_partner_messages(uuid,int,text)` | present · joins `user_state` · `p_folder` |
| `csp_list_partner_messages(uuid,int)` | present (compat overload) |
| `csp_platform_partner_message_unread_count()` | present · admin gate · `partner_to_admin` |
| Unauth list / set / restore / platform unread | `{found:false,error:unauthorized}` |
| Table RLS + FORCE | messages + user_state |
| Direct table privs anon/auth | none (incl. delete) |
| Function EXECUTE | auth only; anon/public false |
| Hard delete of messages in E/F bodies | none |
| Email transport | remains closed (`SELLER_COMM_EMAIL_TRANSPORT_ALLOWED=false`) |

## Authenticated functional E2E

**BLOCKED** — no authorized Staging sessions; no new test users / manual license activation this run.  
RPC/object/grants/anon-denial verified. Partner IDOR with live sessions remains for owner QA.

## Production

Not modified. Ready for consolidated YES: **B → C → D → E → F** (A SKIP).
