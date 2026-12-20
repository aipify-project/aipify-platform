-- Recovery for employee invitation setup accept V3.
-- Restores the V2 accept function currently applied on Staging.
-- Does not drop employee tables, indexes, grants, or helper tables created for Production parity.

create or replace function public.accept_organization_employee_invitation(
  p_token_hash text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid;
  v_email text;
  v_confirmed timestamptz;
  v_full_name text;
  v_row public.organization_employee_invitations%rowtype;
  v_profile public.users%rowtype;
  v_role text;
  v_users_role text;
  v_company_id uuid;
  v_membership_status text;
  v_profile_status text;
begin
  v_user := auth.uid();
  if v_user is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select lower(trim(u.email)), u.email_confirmed_at,
         coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1))
    into v_email, v_confirmed, v_full_name
  from auth.users u
  where u.id = v_user;

  if v_email is null or v_email = '' or v_confirmed is null then
    return jsonb_build_object('ok', false, 'reason', 'email_mismatch');
  end if;

  if nullif(trim(coalesce(p_token_hash, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token_hash');
  end if;

  select * into v_row
  from public.organization_employee_invitations
  where setup_token_hash = trim(p_token_hash)
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'invitation_not_found');
  end if;

  if lower(trim(v_row.email)) is distinct from v_email then
    return jsonb_build_object('ok', false, 'reason', 'email_mismatch');
  end if;

  if v_row.status is distinct from 'pending' or v_row.expires_at <= now() then
    if v_row.status = 'pending' and v_row.expires_at <= now() then
      update public.organization_employee_invitations
      set status = 'expired', updated_at = now()
      where id = v_row.id and status = 'pending';
    end if;
    return jsonb_build_object('ok', false, 'reason', 'invitation_not_pending');
  end if;

  if v_row.employee_profile_id is not null then
    select employee_status into v_profile_status
    from public.organization_employee_profiles
    where id = v_row.employee_profile_id;
    if v_profile_status in ('suspended', 'disabled', 'offboarded') then
      return jsonb_build_object('ok', false, 'reason', 'membership_suspended');
    end if;
  end if;

  select * into v_profile
  from public.users
  where auth_user_id = v_user;

  if not found then
    select c.company_id into v_company_id
    from public.customers c
    where c.id = v_row.organization_id
    limit 1;

    if v_company_id is null then
      return jsonb_build_object('ok', false, 'reason', 'inviting_company_missing');
    end if;

    v_users_role := case
      when v_row.org_role in ('administrator', 'admin') then 'admin'
      when v_row.org_role in ('support', 'support_agent') then 'support'
      else 'staff'
    end;

    insert into public.users (auth_user_id, company_id, full_name, role, account_status)
    values (v_user, v_company_id, coalesce(nullif(v_row.full_name, ''), v_full_name), v_users_role, 'active')
    returning * into v_profile;
  end if;

  select status into v_membership_status
  from public.organization_users
  where organization_id = v_row.organization_id
    and user_id = v_profile.id;

  if v_membership_status in ('suspended', 'removed') then
    return jsonb_build_object(
      'ok', false,
      'reason', 'membership_suspended',
      'membership_status', v_membership_status
    );
  end if;

  v_role := case
    when v_row.org_role in ('owner', 'administrator', 'manager', 'support_agent', 'viewer')
      then v_row.org_role
    when v_row.org_role in ('admin', 'administrator') then 'administrator'
    else 'employee'
  end;

  insert into public.organization_users (
    organization_id, user_id, role, status, invited_at, joined_at
  ) values (
    v_row.organization_id, v_profile.id, v_role, 'active', v_row.created_at, now()
  )
  on conflict (organization_id, user_id) do update set
    role = excluded.role,
    status = 'active',
    joined_at = coalesce(public.organization_users.joined_at, now()),
    updated_at = now()
  where public.organization_users.status in ('invited', 'active');

  select status into v_membership_status
  from public.organization_users
  where organization_id = v_row.organization_id
    and user_id = v_profile.id;

  if v_membership_status is distinct from 'active' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'membership_suspended',
      'membership_status', v_membership_status
    );
  end if;

  insert into public.organization_user_context (user_id, organization_id)
  values (v_profile.id, v_row.organization_id)
  on conflict (user_id) do update set
    organization_id = excluded.organization_id;

  update public.organization_employee_invitations
  set status = 'accepted',
      accepted_at = now(),
      updated_at = now()
  where id = v_row.id;

  if v_row.employee_profile_id is not null then
    update public.organization_employee_profiles
    set employee_status = 'active',
        organization_user_id = (
          select ou.id from public.organization_users ou
          where ou.organization_id = v_row.organization_id and ou.user_id = v_profile.id
        ),
        updated_at = now()
    where id = v_row.employee_profile_id
      and employee_status in ('pending_invitation', 'active');
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'organization_id', v_row.organization_id,
    'home_company_preserved', true
  );
end;
$function$;

revoke all on function public.accept_organization_employee_invitation(text) from public, anon;
grant execute on function public.accept_organization_employee_invitation(text) to authenticated;
