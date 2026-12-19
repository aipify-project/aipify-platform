-- Verify direct free Kompis Web customer writer. Read-only. Creates no rows.

select jsonb_build_object(
  'ensure_fn', to_regprocedure('public.ensure_direct_free_aipify_customer()') is not null,
  'status_fn', to_regprocedure('public.get_direct_free_kompis_web_status()') is not null,
  'website_kompis_plan_col', exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tenant_modules' and column_name = 'website_kompis_plan'
  ),
  'tenant_modules_mode_col', exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tenant_modules' and column_name = 'mode'
  ),
  'tenant_modules_settings_col', exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tenant_modules' and column_name = 'settings'
  ),
  'tenant_modules_enabled_at_col', exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tenant_modules' and column_name = 'enabled_at'
  ),
  'ensure_security_definer', (
    select prosecdef from pg_proc
    where oid = 'public.ensure_direct_free_aipify_customer()'::regprocedure
  ),
  'ensure_search_path', (
    select prosecdef and pg_get_functiondef('public.ensure_direct_free_aipify_customer()'::regprocedure) like '%search_path%'
  ),
  'handle_skips_empty_company', case
    when to_regprocedure('public.handle_new_auth_user()') is null then true
    else pg_get_functiondef('public.handle_new_auth_user()'::regprocedure) like '%Do not invent%'
  end,
  'license_status_free_active', pg_get_functiondef('public.resolve_license_service_status(uuid)'::regprocedure) like '%website_kompis_plan%',
  'overview_includes_free', case
    when to_regprocedure('public.get_platform_portal_licenses_overview()') is null then true
    else pg_get_functiondef('public.get_platform_portal_licenses_overview()'::regprocedure) like '%unconnected%'
  end
) as verify;
