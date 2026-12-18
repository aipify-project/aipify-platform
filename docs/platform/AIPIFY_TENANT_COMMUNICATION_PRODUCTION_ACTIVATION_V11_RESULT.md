# AGENT 3 — TENANT COMMUNICATION PRODUCTION ACTIVATION V11 RESULT

Repo: `aipify-project/aipify-platform`. Isolated worktree. `#584` not merged. Kompis public chain not touched. Staging V8/V9 **not** reapplied.

## Skills

| Flag | Status |
|---|---|
| CODE_READY | YES (#626 code: restore/folder APIs; writer still false) |
| INTEGRATION_READY | YES — Production RPCs exist and match V9 bodies |
| LIVE | Production SQL LIVE. Production **writer** still closed. Code LIVE after #626 merge + aliases READY |
| OPERATIONAL | NO — `TENANT_SELLER_MESSAGES_CORE_APPLIED=false`; 0 programs |
| E2E_VERIFIED | **E2E_BLOCKED** — no tenant_commercial program, license, membership, or owner APP session after real purchase |
| COMPLETE | NO |

## A — PR #626

Merged origin/main (`#625` Team Center) into #626 without rewriting Agent 1/2/4 files. Conflict-free (`ort`).

- PR: https://github.com/aipify-project/aipify-platform/pull/626 **MERGED**
- Merge commit: `45075ea8bdae7b5d0a099d846ed5f98eaf0d430f`
- Preview READY: `dpl_GxpqAXHrpibN5aiqvRDCfzYNgPzo` + `dpl_3ZE5GEkVMdU81UUw2tNTJAhSXYve` on `c4cc76d90`
- Production READY on `45075ea8bdae7b5d0a099d846ed5f98eaf0d430f`:
  - `app.aipify.ai` `dpl_5kk87Kzj7ntJT7Et1U7J2kwVb8Aj`
  - `aipify.ai` `dpl_FLcvZuit6kJa7fDatrzYxCwQpo7Z`

## B — Production SQL (`YES_AGENT3_V11_PRODUCTION_TCM_V8_V9`)

ENV=production PROJECT_REF=`qbcqoixhrvhnuwphefvw`

| Order | File | SHA256 | Ledger |
|---|---|---|---|
| 1 | `docs/sql-candidates/20261129_tenant_commercial_direct_messages_v8.sql` | `875e35a41a9cf85d98e5ba804beb6d3135a6fa9685d7c7c599c1b29290c83dd3` | `20261129143844` `tcm_direct_messages_v8_production` |
| 2 | `docs/sql-candidates/20261129_tenant_commercial_direct_messages_v9_license_actor_bind.sql` | `8f10ea0a7edd875b237332bb7b3f96110486f7be25b510b83545d8d5ad292747` | `20261129143903` `tcm_direct_messages_v9_license_actor_production` |

Staging ledger unchanged: `20261129143104` / `20261129143219`.

### Production postflight (read-only)

- FORCE RLS true on both TCM tables; no policies (default deny)
- anon/authenticated table SELECT/INSERT **false**
- `service_role` table SELECT **true** (Supabase default; BYPASSRLS). Not revoked — candidate SQL does not revoke service_role. Client isolation still holds.
- Helpers: EXECUTE denied for anon + authenticated; **service_role true** (same SQL as Staging; Staging helper service_role was false — environment grant difference, not a SQL change)
- Public RPCs: anon denied; authenticated + service_role allowed
- SECURITY DEFINER `search_path=public`
- V9 license + `tenant_commercial` + actor bind `v_seller := v_actor` present
- Unauthenticated list/send/unread → `{found:false, error:unauthorized}`
- Rows: programs=0, messages=0, state=0. **No Production testwrites.**

Rollback: restore function bodies from the frozen candidate files; **no DROP** without a separate YES.

## C — Writer

**Not flipped.** `YES_TENANT_SELLER_MESSAGES_CORE_APPLIED` was **not** granted.

Agent 1 owns checkout → license → program provisioning. Agent 3 will not create licenses/programs. Contract: TCM RPCs require `sales_partner_programs.kind = tenant_commercial`, `active`, and an **active unexpired** `sales_partner_program_licenses` row scoped to `owner_tenant_id`.

## D — Message chain (code)

Admin `/api/app-portal/tenant-seller-messages` GET/POST/PATCH; seller `/api/app/sales-partner/messages` GET/POST/PATCH. Folders inbox/sent/archive/trash + restore. `sent:false` + `recorded:true` on POST. i18n en/no/sv/da/pl/uk/es. CSP inbox remains `/api/certified-sales-partner/messages`. Support identity not re-touched (V7 LIVE). Authenticated folder/unread E2E **not** run.

## E — Attachments

See `docs/platform/AIPIFY_TCM_ATTACHMENTS_CLAMAV_BUCKET_INVESTIGATION_V11.md`. No apply.

## F — Email

Existing Core outbox + `seller_message_received`. Transport OFF. Recorded ≠ delivered.

## Remaining YES

1. `YES_TENANT_SELLER_MESSAGES_CORE_APPLIED` — writer flip after this Production postflight + both aliases READY on the merged #626 commit
2. Agent 1 real purchase → tenant_commercial program + license (no Agent 3 seed)
3. Owner-authorised APP session E2E (no new Staging logins)
4. Attachments: bucket + ClamAV worker + upload — exact separate YES
5. Email send: recipient + env YES

STOP.
