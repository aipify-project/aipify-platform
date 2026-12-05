-- PRODUCTION/STAGING ROLLBACK (non-destructive) — company seller results v2
-- Forward: 20261205020000_sales_partner_merchant_company_seller_results_v2.sql
-- Drops RPC only. Preserves conversion_events, settlements, lines, memberships, audit.

begin;

drop function if exists public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer);

commit;
