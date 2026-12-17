-- AIPIFY_CORE_LOGIN_FINAL_REPAIR_V2
-- Ordinary APP / employees / sellers: email OTP (or password) is enough for login.
-- Voluntary Authenticator enrollment is preserved — never deleted — and must NOT
-- force a login Authenticator challenge when MFA is not policy-required.
-- SUPER / PLATFORM: keep Owner Policy V2 (email OTP default; Authenticator optional for login).
-- Org-enforced MFA still requires verification when enabled.
-- Does not mint or fake AAL2 / session_verified marks.
-- Does not modify products, commissions, or unrelated modules.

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

  -- Platform/SUPER login: never force Authenticator (Owner Policy V2).
  -- APP/seller: challenge only when policy requires MFA and a factor is enabled.
  -- Voluntary enrollments remain in user_two_factor_settings (enabled may stay true).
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
