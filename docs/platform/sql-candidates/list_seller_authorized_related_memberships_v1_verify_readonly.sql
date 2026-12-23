-- READ ONLY verify for list_seller_authorized_related_memberships_v1.
-- Does not write. Run after an approved apply.

select
  to_regprocedure('public.list_seller_authorized_companies()') is not null as function_present,
  md5(pg_get_functiondef('public.list_seller_authorized_companies()'::regprocedure)) as body_md5,
  pg_get_functiondef('public.list_seller_authorized_companies()'::regprocedure)
    like '%m.status in (''active'', ''invited'', ''waitlist'', ''inactive'', ''removed'')%' as lists_live_statuses,
  pg_get_functiondef('public.list_seller_authorized_companies()'::regprocedure)
    like '%and m.status = ''active''%' as still_filters_active_only,
  pg_get_functiondef('public.list_seller_authorized_companies()'::regprocedure)
    like '%when m.status = ''active'' then nullif(btrim(coalesce(lnk.token%' as tokens_active_only,
  p.prosecdef as security_definer,
  p.proacl::text as acl
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'list_seller_authorized_companies';
