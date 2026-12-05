-- Nondestructive rollback for company seller results V3 reader.
-- Forward: 20261205030000_sales_partner_merchant_company_seller_results_v3.sql
-- Does NOT drop economic/audit history.
-- If RPC was absent before V3 apply: DROP is correct recovery.
-- If a prior definition existed (none in Production as of V2 HOLD): restore from
-- pre-apply snapshot captured during YES install (pg_get_functiondef) — never
-- blind DROP when a prior body must be preserved. Snapshot step is mandatory in
-- Staging YES preflight when to_regprocedure(...) IS NOT NULL.
-- Separate owner YES required to execute.

-- Preferred when prior absent:
drop function if exists public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer);
