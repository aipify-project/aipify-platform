-- ROLLBACK for Staging SCC ledger settlements integrity V2
-- Forward file: 20261204234500_sales_partner_merchant_ledger_settlements_integrity_v2.sql
-- Forward SHA256: 3bb39be8ceb4ec1c64f141047ea211e03b929def9285b48336f23f5d9feb7155
-- Target: auedugihkduoaikfusqe ONLY. Do NOT run on Production without separate YES.
-- Preserves: sales_partner_merchant_conversion_events, sales_partner_merchant_settlements base rows.

begin;

drop function if exists public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text);
drop function if exists public.transition_sales_partner_merchant_settlement(uuid, text, text, text, boolean, text);
drop function if exists public.list_sales_partner_merchant_conversion_events(text, integer);
drop function if exists public.list_sales_partner_merchant_commission_ledger(text, integer);
drop function if exists public.list_sales_partner_merchant_settlements(text, integer);
drop function if exists public.list_sales_partner_merchant_seller_overview(text, integer);
drop function if exists public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text);

drop table if exists public.sales_partner_merchant_settlement_idempotency;
drop table if exists public.sales_partner_merchant_settlement_lines;

-- Restore legacy status check (Y2 original vocabulary).
alter table public.sales_partner_merchant_settlements
  drop constraint if exists sales_partner_merchant_settlements_status_check;

alter table public.sales_partner_merchant_settlements
  add constraint sales_partner_merchant_settlements_status_check
  check (status in ('recorded', 'confirmed', 'void'));

-- Note: rows with extended statuses (ready/in_progress/paid/…) must be cleaned
-- or remapped before this constraint add if any were created after forward apply.
-- Staging E2E uses synthetic rows only; cleanup script deletes SYNTH_* settlements first.

commit;
