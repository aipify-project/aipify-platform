-- Employee invitation setup accept V2.
-- PREPARED ONLY — do not apply without a new exact owner YES.
-- Staging currently lacks organization_employee_invitations. This candidate creates
-- the Production-compatible tables only when they are absent, then installs accept.
-- A verified invitee without a home company can join the inviting organization.
-- Existing home company_id is preserved. Suspended or removed membership is not reactivated.
-- No invitation rows are created. No email is sent.

do $$
begin
  if to_regclass('public.organizations') is null
     or to_regclass('public.users') is null
     or to_regclass('public.organization_users') is null
     or to_regclass('public.customers') is null then
    raise exception 'employee invitation prerequisites missing';
  end if;

  if to_regclass('public.organization_employee_profiles') is null then
    create table public.organization_employee_profiles (
      id uuid primary key default gen_random_uuid(),
      organization_id uuid not null references public.organizations(id) on delete cascade,
      organization_user_id uuid references public.organization_users(id) on delete set null,
      employee_number text,
      full_name text not null,
      email text not null,
      phone text,
      job_title text,
      department_id uuid,
      team_id uuid,
      location_id uuid,
      manager_user_id uuid references public.users(id) on delete set null,
      employment_type text not null default 'full_time',
      employee_status text not null default 'pending_invitation',
      lifecycle_stage text not null default 'active',
      org_role text not null default 'employee',
      custom_role_id uuid,
      start_date date,
      end_date date,
      preferred_language text not null default 'en',
      office_location text,
      emergency_contact jsonb not null default '{}'::jsonb,
      profile_photo_url text,
      notes text,
      metadata jsonb not null default '{}'::jsonb,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      constraint organization_employee_profiles_employee_status_check
        check (employee_status in ('active', 'pending_invitation', 'suspended', 'disabled', 'offboarded')),
      constraint organization_employee_profiles_employment_type_check
        check (employment_type in ('full_time', 'part_time', 'contractor', 'consultant', 'temporary', 'intern', 'custom')),
      constraint organization_employee_profiles_lifecycle_stage_check
        check (lifecycle_stage in ('candidate', 'invited', 'accepted', 'onboarding', 'active', 'role_change', 'offboarding', 'former')),
      constraint organization_employee_profiles_org_role_check
        check (org_role in ('owner', 'administrator', 'manager', 'team_lead', 'employee', 'read_only', 'support'))
    );
    alter table public.organization_employee_profiles enable row level security;
    revoke all on table public.organization_employee_profiles from public, anon, authenticated;
  end if;

  if to_regclass('public.organization_employee_invitations') is null then
    create table public.organization_employee_invitations (
      id uuid primary key default gen_random_uuid(),
      organization_id uuid not null references public.organizations(id) on delete cascade,
      employee_profile_id uuid references public.organization_employee_profiles(id) on delete cascade,
      email text not null,
      full_name text not null,
      org_role text not null default 'employee',
      custom_role_id uuid,
      department_id uuid,
      manager_user_id uuid references public.users(id) on delete set null,
      invited_by_user_id uuid references public.users(id) on delete set null,
      preferred_language text not null default 'en',
      start_date date,
      welcome_message text,
      assigned_pack_keys jsonb not null default '[]'::jsonb,
      assigned_domain_ids jsonb not null default '[]'::jsonb,
      status text not null default 'pending',
      setup_token_hash text,
      expires_at timestamptz not null default (now() + interval '14 days'),
      accepted_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      constraint organization_employee_invitations_status_check
        check (status in ('pending', 'accepted', 'expired', 'cancelled', 'rejected'))
    );
    alter table public.organization_employee_invitations enable row level security;
    revoke all on table public.organization_employee_invitations from public, anon, authenticated;
  end if;
end $$;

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
