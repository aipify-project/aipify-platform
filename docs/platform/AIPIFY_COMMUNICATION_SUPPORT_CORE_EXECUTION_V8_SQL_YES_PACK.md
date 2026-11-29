# AIPIFY_COMMUNICATION_SUPPORT_CORE_EXECUTION_V8 — SQL YES PACK

**Status: NOT APPLIED (except items already applied under prior V7 token — see ledger).**  
This pack is not approval. Forwarding with an explicit YES token below is approval.

## Already applied (do NOT replay)

Token used: `YES_SUPPORT_CORE_V7_PRODUCTION_ITEMS_1_2_3`  
ENV=production PROJECT_REF=`qbcqoixhrvhnuwphefvw`

| # | File | SHA256 | Postflight |
|---|------|--------|------------|
| 1 | `docs/sql-candidates/20261129_support_closed_reply_inbound_admin_notify_v7.sql` | `7fbfa1dc0a01b2f4c55398e133c853ef7bdc67b9f6dc9e27d4343e2472d45dc9` | `reply_app_portal_support_request` contains `case_closed` |
| 2 | `docs/sql-candidates/20261129_support_counts_needs_attention_v7.sql` | `8ac4c8cde0bad350d032b3b1bafdf09fea946da9ddab6613c57ac58d57327f07` | counts include `needs_attention` |
| 3 | `docs/sql-candidates/20261129_support_ticket_identity_enrichment_v7.sql` | `ee0a71ad023c3811a46f83a342cf0140bb0fd70fddde53203dde333fb862c1d0` | `get_platform_support_ticket_identity` returns `identity_complete` |

Grants (postflight): `authenticated` + `service_role` execute = true; `anon` = false.  
Rollback snapshots: `docs/platform/sql-rollback-snapshots/20261129_pre_v8_*.sql`  
Item 4 V7 attachments intent `e6d7b227…` remains **NOT approved / NOT applied**.

Do **not** replay B–F, Notify V3, GACC, or `platform_support_send_public_reply`.

## New candidates requiring separate exact YES

Suggested tokens (owner must paste explicitly):

### YES_TENANT_COMMERCIAL_DIRECT_MESSAGES_V8

ENV=production PROJECT_REF=`qbcqoixhrvhnuwphefvw` (prefer Staging `auedugihkduoaikfusqe` first)

| # | File | SHA256 | Purpose |
|---|------|--------|---------|
| 1 | `docs/sql-candidates/20261129_tenant_commercial_direct_messages_v8.sql` | `875e35a41a9cf85d98e5ba804beb6d3135a6fa9685d7c7c599c1b29290c83dd3` | TCM tables + send/list/read/folder/unread RPCs; membership + org-admin gated; CSP plane forbidden |

Order: single file.  
Preflight: confirm `sales_partner_programs`, `sales_partner_program_memberships`, `organization_users`, `_mta_app_user_id` exist; no `tcm_*` collision.  
Postflight: RPCs present; grants authenticated+service_role only; anon denied; FORCE RLS on new tables; send returns `delivery_status=recorded` only.  
Rollback: drop listed RPCs; retain tables/history unless separate DROP YES.  
Flip `TENANT_SELLER_MESSAGES_CORE_APPLIED` only after Production postflight.

### YES_COMMUNICATION_ATTACHMENTS_STORAGE_SCAN_V8

**Requires real malware scan provider + private bucket plan.** Not upload activation alone.

| # | File | SHA256 | Purpose |
|---|------|--------|---------|
| 1 | `docs/sql-candidates/20261129_communication_attachments_storage_scan_v8.sql` | `65bacde976f28869231760a63c189dc48751a665b6cbbd67b52a260b818acb58` | Metadata + scan + audit tables; signed-URL stub fail-closed; **no bucket create** |

Upload remains `COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED=false` until scan+bucket YES.  
V7 intent `e6d7b227…` is superseded by this candidate for schema; neither creates a bucket.

## Explicitly excluded

- Mass-send / email transport / Agent 4 templates
- Production testwrites / Staging new users / auth bypass
- Website Kompis public chain
- #584
- DROP of existing support/CSP tables
- FORCE RLS changes on existing support tables

## Single-recipient email transport test (not SQL)

Requires separate owner YES naming exact recipient address + send gate. Agent must not guess address or send. Shared Core outbox only; Agent 4 owns templates.
