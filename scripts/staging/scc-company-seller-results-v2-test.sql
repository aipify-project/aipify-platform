-- STAGING ONLY — run after seed under exact owner YES (this file + sha256).
-- AIPIFY_SCC_COMPANY_SELLER_RESULTS_CORE_V2 authenticated read checks.
-- Expect: program availability populated while offset past end → page_empty;
-- program_totals.total_sellers = 50; orders≠invoices; chargeback excluded from eligible;
-- reserved line excluded from eligible; source_freshness_at ≠ generated_at.
-- Actor must be Staging owner/admin (assert_write_actor). Seller/anon/cross-tenant → deny.

-- T1 pagination + program totals
select public.list_sales_partner_merchant_company_seller_results(
  'tenant_commercial',
  '2026-11-01T00:00:00+00'::timestamptz,
  '2026-11-30T23:59:59+00'::timestamptz,
  10,
  0
) as page0;

select public.list_sales_partner_merchant_company_seller_results(
  'tenant_commercial',
  '2026-11-01T00:00:00+00'::timestamptz,
  '2026-11-30T23:59:59+00'::timestamptz,
  10,
  50
) as page_past_end;

-- Operator asserts on JSON:
-- page0.availability = populated
-- page0.pagination.total_sellers = 50
-- page0.program_totals.verified_orders_count >= 1
-- page0.program_totals.verified_invoices_count >= 1
-- page0.program_totals.verified_sales_count =
--   verified_orders_count + verified_invoices_count
-- page0.rows[0] seller1: verified_orders_count=1, verified_invoices_count=1
-- page0.rows seller2: commission_eligible empty / blocked by chargeback
-- page0.rows seller3: commission_eligible empty (reserved)
-- page_past_end.availability = populated
-- page_past_end.page_state = page_empty
-- page_past_end.rows = []
-- page_past_end.program_totals.total_sellers = 50
-- source_freshness_at is ledger max, not equal to generated_at unless coincident

-- T2 negative (expect exception / Unauthorized) — run as seller JWT, anon, other tenant.
-- select public.list_sales_partner_merchant_company_seller_results(); -- seller → FAIL
