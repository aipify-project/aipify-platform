-- READ-ONLY preflight — Staging auedugihkduoaikfusqe ONLY. No writes.
select jsonb_build_object(
  'database', current_database(),
  'plans', to_regclass('public.plans') is not null,
  'subscriptions', to_regclass('public.subscriptions') is not null,
  'customers', to_regclass('public.customers') is not null,
  'companies', to_regclass('public.companies') is not null,
  'organizations', to_regclass('public.organizations') is not null,
  'platform_admin_audit_logs', to_regclass('public.platform_admin_audit_logs') is not null,
  'customer_customer_number', exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'format_customer_number'
  ),
  'customer_mta_sync', exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = '_mta_sync_organization_from_customer'
  ),
  'fn_ppsf258', exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = '_ppsf258_require_platform_access'
  ),
  'fn_assign_rpc', exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'set_platform_portal_customer_commercial_plan'
  ),
  'fn_resolve_capacity', exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = '_resolve_product_package_capacity'
  ),
  'fn_is_platform_admin', exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_platform_admin'
  ),
  'fn_record_platform_admin_audit', exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'record_platform_admin_audit_event'
  ),
  'customers_environment_type', exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'customers' and column_name = 'environment_type'
  ),
  'customers_slug', exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'customers' and column_name = 'slug'
  ),
  'seq_customer_number', exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S' and c.relname = 'customer_number_seq'
  )
) as snapshot;
