-- ROLLBACK: AIPIFY_CORE_LOGIN_FINAL_REPAIR_V2 → prior Owner Policy V2 body
-- Restores: APP/seller needs_verification = enabled AND NOT session_verified
-- (voluntary enrollment forces Authenticator again).
-- Does not delete MFA rows. Does not fake AAL2.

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
    v_needs_verification := coalesce(v_settings.enabled, false) and not v_verified;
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
  'AIPIFY_CORE_AUTHENTICATION_OWNER_POLICY_V2: platform/SUPER never login-gated on Authenticator; APP keeps enabled→verify. session_verified remains truthful (never faked).';
