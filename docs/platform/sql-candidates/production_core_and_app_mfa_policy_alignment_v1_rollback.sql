-- ROLLBACK — YES_PRODUCTION_CORE_AND_APP_MFA_POLICY_ALIGNMENT_V1
-- Environment: Production Core ONLY — qbcqoixhrvhnuwphefvw
-- Restores the live Production function bodies captured 2026-12-19:
--   user_requires_two_factor = Owner Policy V2 (Platform Authenticator optional)
--   get_two_factor_status    = Login Repair V2 (Platform verification skipped)
-- Application-layer rollback is a separate Production deploy of the previous
-- evaluatePlatformPrivilegedAccess / core-mfa-policy bodies.
-- Does not delete MFA factors, recovery codes, or organization policies.
-- Does not fake AAL2.

create or replace function public.user_requires_two_factor(
  p_user_id uuid default public._tfa_app_user_id()
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_policy public.organization_two_factor_policies%rowtype;
  v_base_role text;
  v_org_roles text[];
  v_role text;
begin
  if p_user_id is null then
    return false;
  end if;

  -- SUPER / PLATFORM administrators: email OTP default; Authenticator optional.
  if public._tfa_is_platform_admin(p_user_id) then
    return false;
  end if;

  -- Ordinary APP / partner identities: optional unless org policy enforces.
  v_org_id := public._tfa_current_org_id();
  if v_org_id is null then
    select ou.organization_id into v_org_id
    from public.organization_users ou
    where ou.user_id = p_user_id and ou.status = 'active'
    order by ou.created_at asc
    limit 1;
  end if;

  if v_org_id is not null then
    select * into v_policy
    from public.organization_two_factor_policies
    where organization_id = v_org_id;

    if found then
      if v_policy.enforce_all_users then
        return true;
      end if;

      if v_policy.required_roles is not null
         and jsonb_array_length(v_policy.required_roles) > 0 then
        v_base_role := public._tfa_user_base_role(p_user_id);
        v_org_roles := public._tfa_user_org_roles(p_user_id);

        foreach v_role in array v_org_roles loop
          if v_policy.required_roles ? v_role then
            return true;
          end if;
        end loop;

        if v_base_role is not null and v_policy.required_roles ? v_base_role then
          return true;
        end if;
      end if;
    end if;
  end if;

  return false;
end;
$$;

comment on function public.user_requires_two_factor(uuid) is
  'AIPIFY_CORE_AUTHENTICATION_OWNER_POLICY_V2: SUPER/PLATFORM email OTP default (Authenticator optional). APP/partner optional unless org policy enforces. Does not fake AAL2.';

create or replace function public.get_two_factor_status(
  p_session_fingerprint text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_settings public.user_two_factor_settings%rowtype;
  v_required boolean;
  v_verified boolean;
  v_recovery_remaining int;
  v_is_platform boolean;
  v_needs_verification boolean;
begin
  v_user_id := public._tfa_app_user_id();
  if v_user_id is null then
    return jsonb_build_object('authenticated', false);
  end if;

  select * into v_settings from public.user_two_factor_settings where user_id = v_user_id;
  v_required := public.user_requires_two_factor(v_user_id);
  v_is_platform := public._tfa_is_platform_admin(v_user_id);
  v_verified := case
    when p_session_fingerprint is not null then public.is_session_two_factor_verified(p_session_fingerprint, v_user_id)
    else false
  end;

  select count(*)::int into v_recovery_remaining
  from public.user_two_factor_recovery_codes
  where user_id = v_user_id and used_at is null;

  if v_is_platform then
    v_needs_verification := false;
  else
    v_needs_verification := v_required
      and coalesce(v_settings.enabled, false)
      and not v_verified;
  end if;

  return jsonb_build_object(
    'authenticated', true,
    'enabled', coalesce(v_settings.enabled, false),
    'required', v_required,
    'confirmed_at', v_settings.confirmed_at,
    'last_verified_at', v_settings.last_verified_at,
    'session_verified', v_verified,
    'recovery_codes_remaining', coalesce(v_recovery_remaining, 0),
    'needs_enrollment', v_required and not coalesce(v_settings.enabled, false),
    'needs_verification', v_needs_verification
  );
end;
$$;

comment on function public.get_two_factor_status(text) is
  'AIPIFY_CORE_LOGIN_FINAL_REPAIR_V2: platform/SUPER never login-gated on Authenticator; APP/seller optional enrollments do not force login challenge; org-required MFA still gates. session_verified remains truthful (never faked). Factors never deleted by this function.';
