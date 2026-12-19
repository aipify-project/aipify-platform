-- Verify direct free Kompis Web customer writer V2. Read-only. Creates no rows.
-- Staging-safe: does not cast a missing handle_new_auth_user signature.

select jsonb_build_object(
  'ensure_fn', to_regprocedure('public.ensure_direct_free_aipify_customer()') is not null,
  'status_fn', to_regprocedure('public.get_direct_free_kompis_web_status()') is not null,
  'ensure_security_definer', (
    select p.prosecdef
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'ensure_search_path', (
    select pg_get_functiondef(p.oid) like '%search_path%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'preserves_inactive_customer', (
    select pg_get_functiondef(p.oid) like '%customer_not_active%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'preserves_suspended_license', (
    select pg_get_functiondef(p.oid) like '%preserved_suspended%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'preserves_existing_quota', (
    select pg_get_functiondef(p.oid) like '%settings ? ''answer_quota''%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'handle_skips_empty_company', case
    when to_regprocedure('public.handle_new_auth_user()') is null then true
    else (
      select pg_get_functiondef(p.oid) like '%Do not invent%'
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = 'handle_new_auth_user'
        and pg_get_function_identity_arguments(p.oid) = ''
    )
  end
) as verify;
