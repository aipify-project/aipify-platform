-- Verify direct free Kompis Web customer writer V3. Read-only. Creates no rows.

select jsonb_build_object(
  'ensure_fn', to_regprocedure('public.ensure_direct_free_aipify_customer()') is not null,
  'status_fn', to_regprocedure('public.get_direct_free_kompis_web_status()') is not null,
  'lifecycle_helper', to_regprocedure('public._core_customer_relation_denied(text)') is not null,
  'account_helper', to_regprocedure('public._irp_user_account_ok(uuid)') is not null,
  'ensure_security_definer', (
    select p.prosecdef
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'reuses_account_ok', (
    select pg_get_functiondef(p.oid) like '%_irp_user_account_ok%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'reuses_lifecycle_deny', (
    select pg_get_functiondef(p.oid) like '%_core_customer_relation_denied%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'preserves_existing_license', (
    select pg_get_functiondef(p.oid) like '%preserved_existing%'
       and pg_get_functiondef(p.oid) not like '%on conflict (tenant_id, module_key) do update%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'lifecycle_denies_archived', public._core_customer_relation_denied('archived'),
  'lifecycle_allows_paused', not public._core_customer_relation_denied('paused'),
  'lifecycle_allows_active', not public._core_customer_relation_denied('active')
) as verify;
