-- AIPIFY_CORE_AUTHENTICATION_FINAL_OWNER_POLICY_V1
-- Platform / SUPER: MFA mandatory.
-- APP owners/admins/employees/sellers: email OTP sufficient; TOTP optional.
-- If MFA is enabled on the account, verification remains required.
-- Does not delete or reset any MFA factors/secrets.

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

  -- SUPER / PLATFORM administrators: always required.
  if public._tfa_is_platform_admin(p_user_id) then
    return true;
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
  'AIPIFY_CORE_AUTHENTICATION_FINAL_OWNER_POLICY_V1: mandatory for platform/SUPER admins; optional for ordinary APP/partner users unless org policy enforces. Enabled MFA still requires verification via get_two_factor_status.needs_verification.';

-- Expire prior open challenges instead of stamping verified_at (avoids false "completed" challenges).
create or replace function public.create_two_factor_challenge(
  p_user_id uuid default public._tfa_app_user_id(),
  p_ip_hash text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_caller uuid;
begin
  v_caller := public._tfa_app_user_id();
  if v_caller is null or (p_user_id <> v_caller and not public._tfa_is_platform_admin(v_caller)) then
    raise exception 'Unauthorized';
  end if;

  update public.two_factor_verification_challenges
  set expires_at = least(expires_at, now())
  where user_id = p_user_id
    and verified_at is null
    and expires_at > now();

  insert into public.two_factor_verification_challenges (
    user_id, expires_at, max_attempts, ip_hash
  ) values (
    p_user_id, now() + interval '10 minutes', 5, p_ip_hash
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Reject expired or already-consumed challenges explicitly.
create or replace function public._tfa_complete_challenge(
  p_challenge_id uuid,
  p_method text default 'totp',
  p_ip_hash text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  update public.two_factor_verification_challenges c
  set verified_at = now()
  where c.id = p_challenge_id
    and c.user_id = public._tfa_app_user_id()
    and c.verified_at is null
    and c.expires_at > now()
    and public._tfa_rate_limit_ok(p_challenge_id)
  returning c.user_id into v_user_id;

  if v_user_id is null then
    return false;
  end if;

  update public.user_two_factor_settings
  set last_verified_at = now(), updated_at = now()
  where user_id = v_user_id;

  perform public.log_two_factor_audit_event(
    case when p_method = 'recovery' then 'recovery_code_used' else 'verification_success' end,
    case
      when p_method = 'recovery' then 'Sign-in verified with recovery code'
      else 'Sign-in verified with authenticator code'
    end,
    jsonb_build_object('challenge_id', p_challenge_id, 'method', p_method),
    p_ip_hash
  );

  return true;
end;
$$;
