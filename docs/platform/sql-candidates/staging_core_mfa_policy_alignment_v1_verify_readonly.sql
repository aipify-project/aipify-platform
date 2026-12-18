-- READ ONLY verify — YES_STAGING_CORE_MFA_POLICY_ALIGNMENT_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Does not mutate factors, policies, users, products, or terms.

select jsonb_build_object(
  'requires_forces_app_owner_admin', (
    pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%v_base_role in (''owner'', ''admin'')%'
  ),
  'requires_platform_mandatory', (
    pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%_tfa_is_platform_admin%'
    and pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%return true%'
  ),
  'requires_platform_optional_v2', (
    pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%Authenticator optional%'
  ),
  'status_required_and_enabled', (
    pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%v_required%'
    and pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%coalesce(v_settings.enabled, false)%'
  ),
  'status_platform_skips_verification', (
    pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%if v_is_platform then%'
  ),
  'fixture_is_platform_admin', public._tfa_is_platform_admin('16649acd-2e18-49b8-965d-1cb10c54f6a3'),
  'fixture_requires_two_factor', public.user_requires_two_factor('16649acd-2e18-49b8-965d-1cb10c54f6a3'),
  'platform_linked_users', (
    select count(*) from public.users u
     where public._tfa_is_platform_admin(u.id)
  ),
  'platform_linked_requiring_mfa', (
    select count(*) from public.users u
     where public._tfa_is_platform_admin(u.id)
       and public.user_requires_two_factor(u.id)
  ),
  'non_platform_owner_admin_users', (
    select count(*) from public.users u
     where public._tfa_user_base_role(u.id) in ('owner', 'admin')
       and not public._tfa_is_platform_admin(u.id)
  ),
  'non_platform_owner_admin_requiring_mfa', (
    select count(*) from public.users u
     where public._tfa_user_base_role(u.id) in ('owner', 'admin')
       and not public._tfa_is_platform_admin(u.id)
       and public.user_requires_two_factor(u.id)
  ),
  'users_requiring_mfa', (
    select count(*) from public.users u
     where public.user_requires_two_factor(u.id)
  ),
  'org_policy_count', (select count(*) from public.organization_two_factor_policies),
  'enabled_factor_settings', (select count(*) from public.user_two_factor_settings where enabled),
  'settings_rows', (select count(*) from public.user_two_factor_settings),
  'recovery_codes', (select count(*) from public.user_two_factor_recovery_codes),
  'auth_mfa_factors', (select count(*) from auth.mfa_factors),
  'published_products', (
    select count(*) from public.sales_partner_merchant_products
     where owner_tenant_id = '063c4962-5c3e-4137-88c4-cc304004a436'
       and publication_status = 'published'
  ),
  'terms_published_version', (
    select current_published_version_number
      from public.sales_partner_seller_commission_terms_documents
     where organization_id = '063c4962-5c3e-4137-88c4-cc304004a436'
     limit 1
  ),
  'fixture_membership_owner_active', (
    select ou.role = 'owner' and ou.status = 'active'
      from public.organization_users ou
     where ou.user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
       and ou.organization_id = '063c4962-5c3e-4137-88c4-cc304004a436'
  )
) as staging_mfa_policy_alignment_verify;
