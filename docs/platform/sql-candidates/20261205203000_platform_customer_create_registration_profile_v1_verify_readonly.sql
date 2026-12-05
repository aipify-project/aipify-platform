-- READ-ONLY VERIFY — create_platform_portal_customer registration profile onboarding
-- Token: YES_*_PLATFORM_CUSTOMER_CREATE_REGISTRATION_PROFILE_V1_20261205
-- No writes.

select
  position('registration_profile_on_customer_onboarding' in pg_get_functiondef('public.create_platform_portal_customer(text, text, text, text, text, text)'::regprocedure)) > 0
    as has_onboarding_reg_insert,
  position('''1-5''' in pg_get_functiondef('public.create_platform_portal_customer(text, text, text, text, text, text)'::regprocedure)) > 0
    as has_valid_employee_range,
  position('''company''' in pg_get_functiondef('public.create_platform_portal_customer(text, text, text, text, text, text)'::regprocedure)) > 0
    as has_valid_organization_type,
  position('''registration_profile'', true' in pg_get_functiondef('public.create_platform_portal_customer(text, text, text, text, text, text)'::regprocedure)) > 0
    as returns_registration_created_true;

select grantee, privilege_type
from information_schema.routine_privileges
where specific_schema = 'public'
  and routine_name = 'create_platform_portal_customer'
order by grantee, privilege_type;
