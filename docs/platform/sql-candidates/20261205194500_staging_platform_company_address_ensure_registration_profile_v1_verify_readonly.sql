-- READ-ONLY VERIFY — Staging auedugihkduoaikfusqe (then Production after separate YES)
-- Token pack: YES_STAGING_PLATFORM_COMPANY_ADDRESS_ENSURE_REGISTRATION_PROFILE_V1_20261205
-- No writes. Safe to run before/after apply.

-- 1) Function exists with expected signature
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'update_platform_portal_customer_company_address';

-- 2) Forward body markers (ensure path) vs rollback body (hard-fail)
select
  position('v_created_registration' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as has_ensure_marker,
  position('registration_profile_missing' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as still_mentions_missing_code,
  position('insert into public.organization_registration_profiles' in pg_get_functiondef('public.update_platform_portal_customer_company_address(uuid, text, text, text, text, text, text, text, boolean, text, text, text, text, boolean, boolean, boolean, text, text)'::regprocedure)) > 0
    as has_ensure_insert;

-- 3) Grants (authenticated + service_role execute; anon revoked)
select
  grantee,
  privilege_type
from information_schema.routine_privileges
where specific_schema = 'public'
  and routine_name = 'update_platform_portal_customer_company_address'
order by grantee, privilege_type;

-- 4) Placeholder invoice / lifetime entitlement unchanged (Production identity placeholders)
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
