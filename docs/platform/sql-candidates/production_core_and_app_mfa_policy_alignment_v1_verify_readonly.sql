-- READ ONLY verify — YES_PRODUCTION_CORE_AND_APP_MFA_POLICY_ALIGNMENT_V1
-- Environment: Production Core ONLY — qbcqoixhrvhnuwphefvw
-- Does not mutate factors, policies, users, or security settings.
-- Pre-apply expectation is the live V2 / Repair V2 posture.
-- Post-apply expectation is Platform mandatory and APP optional.

select jsonb_build_object(
  'requires_comment', obj_description('public.user_requires_two_factor(uuid)'::regprocedure, 'pg_proc'),
  'status_comment', obj_description('public.get_two_factor_status(text)'::regprocedure, 'pg_proc'),
  'requires_platform_optional_v2', (
    pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%Authenticator optional%'
  ),
  'requires_platform_mandatory', (
    pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%_tfa_is_platform_admin%'
    and pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%return true%'
    and pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    not like '%Authenticator optional%'
  ),
  'status_platform_skips_verification', (
    pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%if v_is_platform then%'
  ),
  'status_required_and_enabled', (
    pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%v_required%'
    and pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%coalesce(v_settings.enabled, false)%'
  ),
  'platform_admins', (select count(*) from public.platform_admins),
  'platform_linked_users', (
    select count(*) from public.users u
     where public._tfa_is_platform_admin(u.id)
  ),
  'platform_linked_requiring_mfa', (
    select count(*) from public.users u
     where public._tfa_is_platform_admin(u.id)
       and public.user_requires_two_factor(u.id)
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
  'enroll_begin', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'begin_two_factor_enrollment'
  ),
  'enroll_confirm', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'confirm_two_factor_enrollment'
  ),
  'challenge_verify', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'verify_two_factor_challenge'
  ),
  'recovery_regenerate', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'regenerate_two_factor_recovery_codes'
  ),
  'mark_session', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'mark_session_two_factor_verified'
  )
) as production_mfa_policy_core_and_app_alignment_verify;
