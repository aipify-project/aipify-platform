-- PRODUCTION ROLLBACK (non-destructive) — company seller results v1
-- Forward: 20261205013000_sales_partner_merchant_company_seller_results_v1.sql
-- Drops RPC only. Preserves conversion_events, settlements, lines, memberships, audit.

begin;

drop function if exists public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer);

commit;
