-- Employee invitation setup accept.
-- Binds confirmed invitee email. Does not rewrite an existing home company_id.
-- PREPARED ONLY — do not apply without exact owner YES.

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
  v_row public.organization_employee_invitations%rowtype;
  v_profile public.users%rowtype;
  v_role text;
begin
  v_user := auth.uid();
  if v_user is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select lower(trim(u.email)), u.email_confirmed_at
    into v_email, v_confirmed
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
    return jsonb_build_object('ok', false, 'reason', 'invitation_not_pending');
  end if;

  select * into v_profile
  from public.users
  where auth_user_id = v_user;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'user_not_provisioned');
  end if;

  v_role := case
    when v_row.org_role in ('owner', 'administrator', 'manager', 'support_agent', 'viewer')
      then v_row.org_role
    when v_row.org_role in ('admin', 'administrator') then 'administrator'
    else 'viewer'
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
    updated_at = now();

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
        updated_at = now()
    where id = v_row.employee_profile_id;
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
