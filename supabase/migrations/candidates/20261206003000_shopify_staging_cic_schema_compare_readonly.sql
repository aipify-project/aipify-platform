-- READ-ONLY verification — do not apply as DDL.
-- AIPIFY Shopify Staging CIC prerequisite schema compare helper.
-- Target usage: Management API SELECT against Staging auedugihkduoaikfusqe
--               and Production qbcqoixhrvhnuwphefvw separately.

select
  current_setting('request.jwt.claim.role', true) as jwt_role_hint,
  current_database() as db,
  to_regclass('public.app_portal_integration_connections')::text as connections_regclass,
  to_regclass('public.app_portal_integration_credential_vault')::text as vault_regclass,
  to_regclass('public.app_portal_integration_providers')::text as providers_regclass,
  to_regclass('public.shopify_compliance_requests')::text as compliance_regclass,
  to_regprocedure('public.enqueue_shopify_compliance_request(text,text,text,text,jsonb,text,text,integer)')::text as enqueue_regprocedure,
  to_regprocedure('public.process_shopify_compliance_request(uuid,boolean)')::text as process_regprocedure;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'app_portal_integration_connections',
    'app_portal_integration_credential_vault',
    'app_portal_integration_providers',
    'shopify_compliance_requests'
  )
order by 1;

select
  table_name,
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'app_portal_integration_connections',
    'app_portal_integration_credential_vault',
    'shopify_compliance_requests'
  )
order by table_name, ordinal_position;

select
  grantee,
  table_name,
  string_agg(privilege_type, ',' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'app_portal_integration_connections',
    'app_portal_integration_credential_vault',
    'shopify_compliance_requests'
  )
  and grantee in ('anon', 'authenticated', 'service_role', 'public')
group by grantee, table_name
order by table_name, grantee;

select
  i.relname as index_name,
  t.relname as table_name
from pg_index x
join pg_class i on i.oid = x.indexrelid
join pg_class t on t.oid = x.indrelid
join pg_namespace n on n.oid = t.relnamespace
where n.nspname = 'public'
  and t.relname in (
    'app_portal_integration_connections',
    'app_portal_integration_credential_vault',
    'shopify_compliance_requests'
  )
order by t.relname, i.relname;

select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  r.rolname as grantee,
  has_function_privilege(r.oid, p.oid, 'EXECUTE') as can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
cross join pg_roles r
where n.nspname = 'public'
  and p.proname in (
    'enqueue_shopify_compliance_request',
    'process_shopify_compliance_request'
  )
  and r.rolname in ('anon', 'authenticated', 'service_role')
order by 1, 3;
