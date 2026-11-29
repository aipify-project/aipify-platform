# AIPIFY_GLOBAL_COMMUNICATION_SUPPORT_OPERATIONAL_MASTER_V5 — SQL YES pack

**Status:** APPROVAL_READY · **no apply performed by this job** (no SQL, no Production test writes, no email send, transport OFF).  
**Staging:** `auedugihkduoaikfusqe` · **Production:** `qbcqoixhrvhnuwphefvw`  
**Feature owners:** PLATFORM (announcements, support read) · CUSTOMER/Seller messaging (CSP) · email transport = Agent 4

This pack consolidates only SQL that **still needs an owner YES** for the V5 code to show real data. Code in this branch is
fail-closed and works without any of it (no invented counts, rates, or identity fields).

> **Live status is taken from earlier YES packs/results in `docs/platform/` — it was NOT re-verified against Core in this job.**
> Run the read-only preflight listed per item before applying anything. Skip any item already present.

---

## 1) Seller communication — messages (existing candidate files)

Source: `docs/platform/AIPIFY_SELLER_COMMUNICATION_FINAL_ACTIVATION_V3_PRODUCTION_YES_PACK.md`.

| # | File | SHA-256 | Purpose | Preflight (read-only) |
|---|---|---|---|---|
| B | `docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql` | `a6862ce92425a8e7d2822b788b12941d172fe97647d1360df669e49e30803cea` | Per-user folder state + `csp_set_partner_message_folder` / `csp_restore_partner_message_folder` (archive/trash/restore, never hard delete) | `csp_partner_message_user_state` is null |
| C | `docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql` | `7d596d72bcb82d0932ab89e9d198e04a83257e8d6b22351e58047227aadfbd0e` | `csp_partner_message_unread_count` (partner badge) — apply after B | RPC is null |
| E | `docs/platform/sql-candidates/csp_partner_message_list_folder_filter_v1.sql` | `514193646330c800693813743881b1fecf5eef094d4492eadbcdf2df85b34d4e` | `p_folder` filter on `csp_list_partner_messages` — apply after B | list RPC lacks `p_folder` |
| F | `docs/platform/sql-candidates/csp_platform_partner_message_unread_count_v1.sql` | `189598f97db10b917beac94915a65bdcd87d04bfd0d90b1ce912f057f23d81c7` | `csp_platform_partner_message_unread_count` (Platform admin badge) | RPC is null |

**Mark-read:** `csp_mark_partner_message_read` is defined in `docs/platform/sql-candidates/csp_selgere_complete_messages_materials_avatar_v3.sql`
(SHA-256 `5c8654390c3c26239b4a97c5ade9b6669bccbf1cb753c5d4b7c93847ea73092c`) and in the read/archive alert candidate
`csp_message_read_archive_alerts_v4.sql` (SHA-256 `e4d8c4d6d1e64bae3ecbb26de5f5dcd4aa7ccf0f17154ee01c34cea196838c7d`, `PREPARED_ONLY`).
No new mark-read SQL was authored. Confirm `csp_mark_partner_message_read` exists on the target project; if it is missing,
the earlier v3 pack covers it — do not apply v4 over a working v3 without a separate YES.

Order after YES: **B → C → E → F** (Staging additive: E → F where A–D already present).

## 2) Announcement Center — audience "Both"

| # | File | SHA-256 | Purpose |
|---|---|---|---|
| D | `docs/platform/sql-candidates/global_announcement_audience_both_v1.sql` | `9a33ee148d9f642af86f640ee1912482eeaee1ea36d1064ccfaf7fc5c8bbc606` | Adds `sellers_and_app_customers` to the audience CHECK. Required for the UI "Both" group (single audience, one publish). **Separate explicit "Begge" YES.** |

Phase 272 base migration `supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql`
(SHA-256 `360adfabb9028078cc9744828437042c4a1914198a95f5c5e14a6d85e54d793c`) — already on Production; **SKIP**.

## 3) Platform Support — read / persist (existing candidates)

Status per `docs/platform/AIPIFY_CORE_SUPPORT_COMPLETE_TWO_WAY_COMMUNICATION_V1_APPROVAL_READY.md` and
`lib/platform-portal/support-center/sql-candidate-contract.ts` (read RPCs + persist/timeline recorded as applied on Production).

| File | SHA-256 | Note |
|---|---|---|
| `docs/platform/sql-candidates/app_portal_support_customer_visible_messages_in_get_v1.sql` | `3582eb87ad1efe3547e63821b59c7d0505239545b728683faf4808825e1a9617` | Recorded applied in `AIPIFY_SUPPORT_TWO_WAY_PRODUCTION_SQL_V1_APPLY_RESULT.md` — verify, then skip |
| `docs/platform/sql-candidates/app_portal_support_hide_internal_notes_from_customers_v1.sql` | `6d2732c5e2058af1396215c533bf13f01cda40f604da925095283e421300f03a` | Verify presence; apply only if missing |
| `docs/platform/sql-candidates/platform_support_include_public_web_partner_in_admin_list_v1.sql` | `ec2bf7fa4fb326bd5132a80b3c8eff06f79e6102511aee5438427b42244ff611` | Web/partner tickets in admin list — verify, apply only if missing |
| `docs/platform/sql-candidates/platform_support_center_persist_and_timeline_rpc_v1.sql` | `7f1a499438d453ab8ab7bef441c2d3cfbdb1628177fef383ee47b4e0277c2df9` | Contract marks applied on Production — skip |
| `docs/platform/sql-candidates/platform_support_center_staging_batch_v1.sql` | `96991c0cccce9ad23f7d6f4696b888aba9a13b4f37ee13e52652bbf715501c95` | Staging batch (schema + write RPCs) — Staging only, if not present |
| `docs/platform/NOT_APPLIED_platform_support_tickets_cross_tenant_read_rpc_v1.sql` | `63ed974a50229e828b34e0eb99be00080a8b84b48258414f64ce802039134291` | Read RPC source — verify against live |

## 4) Gaps with NO SQL file yet (code is ready; SQL must be authored + YES'd separately)

These are intentionally **not** authored or applied here. The V5 code treats each as "unavailable" until Core provides it.

| Gap | What the code does today | What Core would need (additive migration, never edit applied files) |
|---|---|---|
| **Support identity enrichment** | `PlatformSupportTicketsListItem` parses optional `customer_id`, `product_label`, `avatar_url`; null when absent. UI shows them only when present. | `list_platform_app_portal_support_requests` / `get_platform_app_portal_support_request` return `customer_id`, `product_label`, `avatar_url` per item (tenant-safe, no PII beyond what Platform already sees). |
| **Support "needs attention" split** | Sidebar badge reads `waiting_for_aipify` if the counts payload has it, otherwise `waiting`; null on any failure (no badge, never 0). | `get_platform_app_portal_support_request_counts` to add a `waiting_for_aipify` count so the badge is not a generic waiting total. |
| **Announcement delivery rate** | Parser returns `null` (UI "Not measured") when rate is missing/invalid. | Phase 272 SQL still defaults `global_announcement_analytics.delivery_success_rate` to **100** and averages with `coalesce(avg(...), 98.5)` in the overview RPC. A new additive migration should store/return `null` when no delivery was measured, so the UI does not display a default as fact. |

## 5) Explicitly out of scope / not requested

- Email transport / template registration (Agent 4). Event keys only: `lib/communication/shared-system-email-events.ts`.
- Mass announcement email delivery — stays OFF.
- License activation, billing, auth/MFA, DNS, secrets, Website Kompis public chain (frozen).

## Copy-paste YES (owner chooses)

> YES: apply seller messaging SQL B → C → E → F (exact SHA-256 above) to `<project ref>` only, ledger-safe, skip-if-exists. No email. No mass-send.

> YES (separate): apply announcement audience "Both" SQL D (SHA-256 `9a33ee14…c606`) to `<project ref>` only.
