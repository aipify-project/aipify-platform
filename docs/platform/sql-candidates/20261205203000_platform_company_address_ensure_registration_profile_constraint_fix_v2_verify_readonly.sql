-- READ-ONLY VERIFY — Staging auedugihkduoaikfusqe then Production qbcqoixhrvhnuwphefvw after separate YES
-- Token pack: YES_*_PLATFORM_COMPANY_ADDRESS_ENSURE_REGISTRATION_PROFILE_CONSTRAINT_FIX_V2_20261205
-- No writes. Safe to run before/after apply.

-- 1) Function exists with expected signature
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'update_platform_portal_customer_company_address';

-- 2) Constraint-fix markers (PASS when all true except has_invalid_employee_literal / has_invalid_org_type_literal)
select
  position('v_created_registration' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as has_ensure_marker,
  position('insert into public.organization_registration_profiles' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as has_ensure_insert,
  position('''1-5''' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as has_valid_employee_range_literal,
  position('''company''' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as has_valid_organization_type_literal,
  position('''unspecified'', ''unspecified'', ''customer''' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as has_invalid_v1_triple_literal;

-- 3) Grants
select
  grantee,
  privilege_type
from information_schema.routine_privileges
where specific_schema = 'public'
  and routine_name = 'update_platform_portal_customer_company_address'
order by grantee, privilege_type;

-- 4) Placeholder invoice unchanged (Production; Staging may lack invoices table)
select
  invoice_number,
  status,
  amount::text,
  currency,
  kid_number,
  provider_payment_id
from public.invoices
where invoice_number = 'AIP-INV-000001'
limit 1;
