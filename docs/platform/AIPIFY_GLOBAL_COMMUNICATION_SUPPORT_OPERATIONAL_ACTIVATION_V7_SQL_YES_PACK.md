# AIPIFY_GLOBAL_COMMUNICATION_SUPPORT_OPERATIONAL_ACTIVATION_V7 — SQL YES PACK

**Status: NOT APPLIED. This pack is not approval. Do not replay blindly.**

Project ref: **Production `qbcqoixhrvhnuwphefvw`**. Staging `auedugihkduoaikfusqe` first if the owner wants a Staging pass. No grants/SQL in this V7 code PR.

Existing LIVE (do **not** reapply): seller communication B–F, Support Notify V3, GACC `sellers_and_app_customers`, `platform_support_send_public_reply`.

Email / mass-send / Production testwrites / attachments upload stay OFF until their own YES.

## Order (if approved later)

| # | File | SHA256 | Purpose |
|---|------|--------|---------|
| 1 | `docs/sql-candidates/20261129_support_closed_reply_inbound_admin_notify_v7.sql` | `7fbfa1dc0a01b2f4c55398e133c853ef7bdc67b9f6dc9e27d4343e2472d45dc9` | Block customer reply on closed/archived; no silent reopen. Platform needs-attention via `waiting_for_aipify`. |
| 2 | `docs/sql-candidates/20261129_support_counts_needs_attention_v7.sql` | `8ac4c8cde0bad350d032b3b1bafdf09fea946da9ddab6613c57ac58d57327f07` | Add `waiting_for_aipify` + `needs_attention` counts. |
| 3 | `docs/sql-candidates/20261129_support_ticket_identity_enrichment_v7.sql` | `ee0a71ad023c3811a46f83a342cf0140bb0fd70fddde53203dde333fb862c1d0` | Unique `customer_id` + organization name; `product_label`/`avatar_url` stay null until proven. |
| 4 | `docs/sql-candidates/20261129_communication_attachments_storage_v7.sql` | `e6d7b227fdc2dd061c6d83a4347d95c2e95c1eec9ae2b65be1eb34f29f816b11` | Storage intent only — **do not apply** until scan/cleanup + private bucket YES. No bucket create in file. |

## Preflight

- Confirm function names exist; do not drop audit tables.
- Confirm Notify V3 `record_presence_notification` signature is unchanged before any presence work (this pack does **not** notify the customer tenant on inbound reply).
- Snapshot current `reply_app_portal_support_request` and `get_platform_app_portal_support_request_counts` bodies.

## Postflight

- Closed ticket: `reply_app_portal_support_request` raises `case_closed`.
- Counts JSON includes `needs_attention` and `waiting_for_aipify`.
- Identity RPC returns `customer_id` only when exactly one `customers` row exists for the company.
- No email send, no mass-send, no attachment objects.

## Rollback / containment

- Restore prior function bodies from catalog snapshot.
- Do not delete `app_portal_support_request_messages` or audit history.
- Do not FORCE RLS changes in this pack (support tables currently RLS on, FORCE off).

## Not in this pack

- Tenant-commercial seller DM RPCs (no existing Core send function).
- Email transport / Agent 4 templates.
- Mark-read (already LIVE: `csp_mark_partner_message_read`).
