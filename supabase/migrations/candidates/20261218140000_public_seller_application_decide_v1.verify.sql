-- VERIFY — PUBLIC SELLER APPLICATION DECIDE V1 (read-only)
select jsonb_build_object(
  'decide_present', (
    to_regprocedure('public.decide_platform_public_seller_application(uuid,text,text,text)') is not null
  ),
  'list_present', (
    to_regprocedure('public.list_platform_public_seller_applications()') is not null
  ),
  'platform_access_helper', (
    to_regprocedure('public._ppsf258_require_platform_access()') is not null
  )
) as verify;
