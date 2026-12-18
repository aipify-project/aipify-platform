select
  (select count(*) from pg_proc where proname = '_is_seller_only_applicant')::int as helper_present,
  (select count(*) from pg_proc where proname = 'list_platform_public_seller_applications')::int as list_present,
  (position('_is_seller_only_applicant' in pg_get_functiondef('public.get_platform_portal_customers()'::regprocedure)) > 0) as customers_rpc_filtered;
