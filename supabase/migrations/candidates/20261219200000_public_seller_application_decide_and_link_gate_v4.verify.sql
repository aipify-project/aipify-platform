select
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'decide_platform_public_seller_application'
  ) as decide_present,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'resolve_growth_partner_public_link'
  ) as resolve_present,
  (
    select pg_get_functiondef('public.resolve_growth_partner_public_link(text)'::regprocedure)
      like '%approved%'
     and pg_get_functiondef('public.resolve_growth_partner_public_link(text)'::regprocedure)
      like '%certified%'
  ) as resolve_requires_approval_and_cert;
