# AGENT 3 — TENANT COMMUNICATION CORE ACTIVATION V10 RESULT

Repo: `aipify-project/aipify-platform`. Isolated worktree. `#584` not merged. Kompis public chain not touched.

## Skills

| Flag | Status |
|---|---|
| CODE_READY | YES (API + i18n restore/folder; CORE_APPLIED still false) |
| INTEGRATION_READY | YES on Staging Core RPCs; Production Core not applied |
| LIVE | Production **code** READY on `7d2fccab7` (V9 ancestor). Staging SQL LIVE. Production SQL **not** LIVE |
| OPERATIONAL | NO — writer closed; no tenant_commercial program |
| E2E_VERIFIED | **E2E_BLOCKED** — programs=0, no real session/license; no seed |
| COMPLETE | NO |

## A+B Staging SQL (token `YES_AGENT3_V10_STAGING_TCM_V8_V9`)

ENV=`staging` PROJECT_REF=`auedugihkduoaikfusqe`. Not Production.

| Order | File | SHA256 | Ledger version | Name |
|---|---|---|---|---|
| 1 | `docs/sql-candidates/20261129_tenant_commercial_direct_messages_v8.sql` | `875e35a41a9cf85d98e5ba804beb6d3135a6fa9685d7c7c599c1b29290c83dd3` | `20261129143104` | `tcm_direct_messages_v8_staging` |
| 2 | `docs/sql-candidates/20261129_tenant_commercial_direct_messages_v9_license_actor_bind.sql` | `8f10ea0a7edd875b237332bb7b3f96110486f7be25b510b83545d8d5ad292747` | `20261129143219` | `tcm_direct_messages_v9_license_actor_staging` |

V9 applied only after V8 postflight PASS. No seed. No DROP. No Production apply.

### Staging postflight

- Tables `tcm_program_messages`, `tcm_program_message_user_state`: RLS true, **FORCE RLS** true, **no policies** (default deny)
- `anon`/`authenticated` table SELECT/INSERT/UPDATE: **false**. `service_role` SELECT: **false**
- Helpers `_tcm_require_program`, `_tcm_is_tenant_admin`: EXECUTE denied for anon, authenticated, service_role
- Public RPCs: EXECUTE authenticated + service_role; **anon denied**
- All TCM functions SECURITY DEFINER `search_path=public`
- V9 `_tcm_require_program`: `tenant_commercial` + active program + active unexpired license + matching `owner_tenant_id`
- V9 `tcm_send_program_message`: `seller_to_admin` binds `v_seller := v_actor` (`_mta_app_user_id()`); returns `delivery_status=recorded`, `email=false`, `mass_send=false`
- Row counts after apply: programs=0, messages=0, state=0
- Unauthenticated RPC calls return `{found:false, error:unauthorized}` for list, send, unread, read, set_folder, restore

## C Verification

Local fixtures: access IDOR/cross-tenant/CSP/inactive membership/mass-send; recorded ≠ delivered; CORE_APPLIED false; restore/send fail-closed without RPC.

Not proven with a real user: expired license, org-admin, active seller membership, IDOR across tenants, read/unread lifecycle. **E2E_BLOCKED** — do not invent licenses/programs.

## D Production

- TCM tables=0, functions=0 on `qbcqoixhrvhnuwphefvw`
- `TENANT_SELLER_MESSAGES_CORE_APPLIED` remains **false**
- Production aliases (2026-11-29): both READY on `7d2fccab71c64d545ad3bf3fcf57614945363c31`
  - `aipify-platform` `dpl_9kmJRGUuVHGZ1TS68pY7txyPBJQ6`
  - `aipify-platform-iz5z` `dpl_Gw4BDpxzYtjyPLp3EtvRtqNT6GaJ`
- Next YES: `docs/platform/AIPIFY_TENANT_COMMUNICATION_CORE_ACTIVATION_V10_PRODUCTION_YES_PACK.md`

## E Communication chain

Seller PATCH now covers folder/restore/mark_read (same Core RPCs as admin). Agent 2 layout / Agent 4 panel chrome not overwritten. i18n `tenantSellerMessages.actions.*` in en/no/sv/da/pl/uk/es.

## F Attachments

Scan SQL **not applied**. Upload remains false.

Live private buckets (`csp-product-media`, `marketing-materials`, Production `companion-attachments`) must **not** be reused (CSP / companion mix).

Recommendation (no install): dedicated private bucket `tcm-message-attachments` + `clamav_private_worker` when compute exists — closest fit to current Supabase Storage. GuardDuty and R2 need accounts not in Core. Fail-closed scan, MIME/magic bytes, 10 MiB, 60s signed GET only when CLEAN, 90-day retention, tenant prefix. Separate YES required.

## G Email

Existing Core outbox + Agent 4 handoff (`seller_message_received`). Transport **OFF**. No parallel mailer. Recorded is not delivered.

## Blockers

1. Production V8 then V9 SQL YES
2. Writer YES `YES_TENANT_SELLER_MESSAGES_CORE_APPLIED`
3. Real tenant_commercial program + active license + membership (Agent 1) before E2E
4. Agent 4 panel wiring to restore/folder actions
5. Attachment scanner + bucket YES before upload

STOP.
