-- READ-ONLY verify — Finance RLS P0
-- Safe on Production qbcqoixhrvhnuwphefvw before and after apply.
-- SQL_APPLY of this file: RO only (SELECT / catalog introspection).

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'platform_invoice_economic_classifications';

select polname, polcmd, pg_get_expr(polqual, polrelid) as using_expr
from pg_policy
where polrelid = 'public.platform_invoice_economic_classifications'::regclass
order by polname;

select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'platform_invoice_economic_classifications'
  and grantee in ('anon', 'authenticated', 'service_role', 'public')
order by grantee, privilege_type;

select count(*)::int as classification_rows
from public.platform_invoice_economic_classifications;

select invoice_id, record_class, definition_version
from public.platform_invoice_economic_classifications
where invoice_id = '5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf';

select
  to_regprocedure('public.get_platform_finance_invoice_register(boolean)') is not null
    as invoice_register_rpc_present,
  to_regprocedure('public.is_platform_admin()') is not null
    as is_platform_admin_present;

-- Expected AFTER successful P0 apply:
--   rls_enabled=true
--   policy platform_invoice_economic_classifications_select_platform_admin (SELECT / is_platform_admin())
--   authenticated: SELECT only
--   service_role: SELECT
--   anon/public: no grants
--   classification row for 5ddc5fbb… / manual_lifetime_placeholder preserved
--   Security Advisor rls_disabled_in_public cleared for this table
