-- Verify direct free Kompis Web customer writer V4.1. Read-only. Creates no rows.

select jsonb_build_object(
  'ensure_fn', to_regprocedure('public.ensure_direct_free_aipify_customer()') is not null,
  'status_fn', to_regprocedure('public.get_direct_free_kompis_web_status()') is not null,
  'lifecycle_helper', to_regprocedure('public._core_customer_relation_denied(text)') is not null,
  'account_helper', to_regprocedure('public._irp_user_account_ok(uuid)') is not null,
  'commercial_helper', to_regprocedure('public._direct_free_commercial_entitlement_present(uuid)') is not null,
  'eligibility_helper', (
    select count(*) = 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = '_direct_free_uninitialized_module_eligible'
  ),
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
  'null_plan_alone_not_eligibility', (
    select pg_get_functiondef(p.oid) like '%NULL plan alone is not eligibility%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = '_direct_free_uninitialized_module_eligible'
  ),
  'optional_tables_dynamic', (
    select pg_get_functiondef(p.oid) like '%execute $q$%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = '_direct_free_commercial_entitlement_present'
  ),
  'initializes_eligible_uninitialized', (
    select pg_get_functiondef(p.oid) like '%initialized_uninitialized%'
       and pg_get_functiondef(p.oid) like '%_direct_free_uninitialized_module_eligible%'
       and pg_get_functiondef(p.oid) not like '%on conflict (tenant_id, module_key) do update%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'ensure_direct_free_aipify_customer'
      and pg_get_function_identity_arguments(p.oid) = ''
  ),
  'preserves_existing_quota', (
    select pg_get_functiondef(p.oid) like '%? ''answer_quota''%'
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
