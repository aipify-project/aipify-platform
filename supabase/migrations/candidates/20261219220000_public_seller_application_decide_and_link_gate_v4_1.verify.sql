select
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'decide_platform_public_seller_application'
  ) as decide_present,
  (
    select pg_get_constraintdef(oid)
    from pg_constraint
    where conname = 'growth_partner_app_profiles_partner_status_check'
    limit 1
  ) like '%approved%' as partner_status_allows_approved,
  (
    select pg_get_functiondef('public.resolve_growth_partner_public_link(text)'::regprocedure)
      like '%passed%'
     and pg_get_functiondef('public.resolve_growth_partner_public_link(text)'::regprocedure)
      like '%archived%'
     and pg_get_functiondef('public.resolve_growth_partner_public_link(text)'::regprocedure)
      like '%csp_product_certifications%'
  ) as resolve_requires_live_cert_and_product_pass;
