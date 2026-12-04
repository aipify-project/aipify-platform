-- PRODUCTION ROLLBACK (non-destructive) — SCC integrity V2 + eligible VOLATILE hotfix
-- Forward:
--   20261204234500_sales_partner_merchant_ledger_settlements_integrity_v2.sql
--   20261204241000_scc_settlement_eligible_volatile_hotfix_v1.sql
-- Target: qbcqoixhrvhnuwphefvw ONLY after exact owner YES.
--
-- PRESERVES:
--   sales_partner_merchant_conversion_events (all rows)
--   sales_partner_merchant_settlements (all rows, including extended statuses)
--   sales_partner_merchant_settlement_lines (history)
--   sales_partner_merchant_settlement_idempotency (history)
--   trust_audit_events (never touched)
--
-- REMOVES only RPC surface (readers/writers/eligible helper).
-- Does NOT restore legacy status_check (would fail if ready/paid/… rows exist).
-- Tables remain; APP stays fail-closed while MERCHANT_LEDGER_CORE_READY=false.

begin;

drop function if exists public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text);
drop function if exists public.transition_sales_partner_merchant_settlement(uuid, text, text, text, boolean, text);
drop function if exists public.list_sales_partner_merchant_conversion_events(text, integer);
drop function if exists public.list_sales_partner_merchant_commission_ledger(text, integer);
drop function if exists public.list_sales_partner_merchant_settlements(text, integer);
drop function if exists public.list_sales_partner_merchant_seller_overview(text, integer);
drop function if exists public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text);

-- Intentionally NOT dropping:
--   sales_partner_merchant_settlement_lines
--   sales_partner_merchant_settlement_idempotency

commit;
