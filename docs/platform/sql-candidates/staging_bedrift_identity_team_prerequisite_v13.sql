-- PREPARED_ONLY — Staging schema-only prerequisite for Bedrift team RPCs.
-- AIPIFY APP CORE DEPENDENCY RESOLUTION MASTER V13
--
-- TARGET: auedugihkduoaikfusqe ONLY. No Production. No seed. No DROP of existing objects.
-- No auth-user copy. No Agent 1 2FA/auth mutation. No Agent 4 branding mutation.
--
-- PURPOSE
--   Install the minimum missing tables/helpers/RPCs so V11 Bedrift candidates can apply:
--     get_customer_team_center_member_status_v1.sql
--     restore_organization_user_v1.sql
--
-- EFFECTS (when applied)
--   + public.organization_audit_logs (if missing)
--   + public.team_invitations (if missing)
--   + helpers: _mta_map_user_role, _mta_create_audit_log, _mta_backfill_memberships,
--              _mta_require_organization, _irp_require_permission, _irp_log_identity_event,
--              _app_is_non_production_identity
--   + RPCs: get_customer_team_center (baseline status='active'),
--           update_organization_user_role, suspend_organization_user
--   Last active owner cannot be suspended or demoted (containment vs Production body).
--
-- NON-EFFECTS
--   Does NOT apply member-status or restore candidates
--   Does NOT enable invite email
--   Does NOT open Appearance publish/bind
--   Does NOT copy Production data
--
-- DEPENDS ON (already present on Staging)
--   public.organizations, organization_users, organization_user_context, users, customers
--   public._mta_app_user_id(), _mta_membership_active(uuid,uuid)
--   public.has_organization_permission(text), _presence_tenant_for_auth()
--   public._irp_has_permission(text, uuid)
--
-- ROLLBACK
--   DROP FUNCTION public.suspend_organization_user(uuid);
--   DROP FUNCTION public.update_organization_user_role(uuid, text);
--   DROP FUNCTION public.get_customer_team_center();
--   DROP FUNCTION public._app_is_non_production_identity(text, text);
--   DROP FUNCTION public._irp_log_identity_event(uuid, text, jsonb);
--   DROP FUNCTION public._irp_require_permission(text, uuid);
--   DROP FUNCTION public._mta_require_organization(uuid);
--   DROP FUNCTION public._mta_backfill_memberships(uuid);
--   DROP FUNCTION public._mta_create_audit_log(uuid, text, text, uuid, boolean, boolean, text, jsonb);
--   DROP FUNCTION public._mta_map_user_role(text);
--   DROP TABLE IF EXISTS public.team_invitations;
--   DROP TABLE IF EXISTS public.organization_audit_logs;
--   (Only if created by this patch; verify empty / no production-critical rows first.)

-- ---------------------------------------------------------------------------
-- 1) Tables
-- ---------------------------------------------------------------------------
create table if not exists public.organization_audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_user_id uuid references public.users (id) on delete set null,
  actor_role text,
  action_type text not null,
  entity_type text,
  entity_id uuid,
  ai_involved boolean not null default false,
  approval_required boolean not null default false,
  approval_status text check (
    approval_status is null or approval_status in ('pending', 'approved', 'rejected', 'skipped')
  ),
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists organization_audit_logs_org_idx
  on public.organization_audit_logs (organization_id, created_at desc);

alter table public.organization_audit_logs enable row level security;
revoke all on public.organization_audit_logs from authenticated, anon;

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  email text not null,
  role text not null default 'staff',
  department text,
  welcome_message text,
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'expired', 'cancelled')
  ),
  invited_by text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists team_invitations_customer_id_idx
  on public.team_invitations (customer_id);

alter table public.team_invitations enable row level security;
revoke all on public.team_invitations from authenticated, anon;

-- ---------------------------------------------------------------------------
-- 2) MTA helpers
-- ---------------------------------------------------------------------------
create or replace function public._mta_map_user_role(p_role text)
returns text
language sql
immutable
as $$
  select case p_role
    when 'owner' then 'owner'
    when 'admin' then 'administrator'
    when 'staff' then 'manager'
    when 'support' then 'support_agent'
    when 'read_only' then 'viewer'
    else 'viewer'
  end;
$$;

create or replace function public._mta_create_audit_log(
  p_organization_id uuid,
  p_action_type text,
  p_entity_type text default null,
  p_entity_id uuid default null,
  p_ai_involved boolean default false,
  p_approval_required boolean default false,
  p_approval_status text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_membership public.organization_users;
  v_id uuid;
begin
  v_user_id := public._mta_app_user_id();
  v_membership := public._mta_membership_active(p_organization_id, v_user_id);
  insert into public.organization_audit_logs (
    organization_id, actor_user_id, actor_role, action_type, entity_type, entity_id,
    ai_involved, approval_required, approval_status, metadata
  ) values (
    p_organization_id, v_user_id, v_membership.role, p_action_type, p_entity_type, p_entity_id,
    p_ai_involved, p_approval_required, p_approval_status, p_metadata
  ) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public._mta_backfill_memberships(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.organization_users (organization_id, user_id, role, status, joined_at)
  select
    p_organization_id,
    u.id,
    public._mta_map_user_role(u.role),
    'active',
    coalesce(u.created_at, now())
  from public.users u
  join public.customers c on c.company_id = u.company_id
  where c.id = p_organization_id
  on conflict (organization_id, user_id) do update set
    role = excluded.role,
    status = case when organization_users.status = 'removed' then organization_users.status else 'active' end,
    updated_at = now();
end;
$$;

create or replace function public._mta_require_organization(p_organization_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_org_id uuid;
  v_membership public.organization_users;
begin
  v_user_id := public._mta_app_user_id();
  if v_user_id is null then raise exception 'Unauthorized'; end if;

  if p_organization_id is not null then
    v_org_id := p_organization_id;
  else
    select ouc.organization_id into v_org_id
    from public.organization_user_context ouc
    where ouc.user_id = v_user_id;
  end if;

  if v_org_id is null then
    select ou.organization_id into v_org_id
    from public.organization_users ou
    where ou.user_id = v_user_id and ou.status = 'active'
    order by ou.joined_at nulls last, ou.created_at
    limit 1;
  end if;

  if v_org_id is null then
    select c.id into v_org_id
    from public.customers c
    join public.users u on u.company_id = c.company_id
    where u.id = v_user_id
    limit 1;
  end if;

  if v_org_id is null then raise exception 'Organization context required'; end if;

  perform public._mta_backfill_memberships(v_org_id);

  v_membership := public._mta_membership_active(v_org_id, v_user_id);
  if v_membership is null then raise exception 'Access denied for organization'; end if;

  insert into public.organization_user_context (user_id, organization_id, updated_at)
  values (v_user_id, v_org_id, now())
  on conflict (user_id) do update set organization_id = excluded.organization_id, updated_at = now();

  return v_org_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3) IRP helpers
-- ---------------------------------------------------------------------------
create or replace function public._irp_require_permission(
  p_permission_key text,
  p_organization_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public._irp_has_permission(p_permission_key, p_organization_id) then
    raise exception 'Permission denied: %', p_permission_key;
  end if;
end;
$$;

create or replace function public._irp_log_identity_event(
  p_organization_id uuid,
  p_action_type text,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  return public._mta_create_audit_log(
    p_organization_id, p_action_type, 'identity', null, false, false, null, p_metadata
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Non-production identity filter + team center baseline
-- ---------------------------------------------------------------------------
create or replace function public._app_is_non_production_identity(
  p_email text,
  p_full_name text
)
returns boolean
language sql
immutable
as $$
  select
    case
      when coalesce(nullif(btrim(p_email), ''), '') = ''
        and coalesce(nullif(btrim(p_full_name), ''), '') = ''
        then false
      when lower(coalesce(p_email, '')) ~ '\.invalid$' then true
      when lower(coalesce(p_email, '')) ~ '@example\.com$' then true
      when lower(coalesce(p_email, '')) ~ '@example\.' then true
      when lower(coalesce(p_email, '')) like '%@aipify-gate.invalid' then true
      when lower(coalesce(p_email, '')) like '%aipify-showcase.invalid' then true
      when coalesce(p_full_name, '') ~* '^oaa-debug-' then true
      when coalesce(p_full_name, '') ~* '^oaa-direct-grant-probe-' then true
      when coalesce(p_full_name, '') ~* '^oaa-gate-' then true
      when coalesce(p_full_name, '') ~* '-smoke-viewer-' then true
      when coalesce(p_full_name, '') ~* '-probe-' then true
      when coalesce(p_full_name, '') ~* '^p[0-9]+[a-z]*-smoke-' then true
      else false
    end;
$$;

revoke all on function public._app_is_non_production_identity(text, text) from public, anon, authenticated;
grant execute on function public._app_is_non_production_identity(text, text) to service_role;

create or replace function public.get_customer_team_center()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_company_id uuid;
begin
  if not public.has_organization_permission('users.view') then
    raise exception 'Permission denied: users.view';
  end if;

  v_tenant_id := public._presence_tenant_for_auth();
  if v_tenant_id is null then
    return jsonb_build_object('has_customer', false);
  end if;

  select c.company_id into v_company_id
  from public.customers c
  where c.id = v_tenant_id;

  return jsonb_build_object(
    'has_customer', true,
    'members', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'id', u.id,
        'name', u.full_name,
        'email', coalesce(au.email, ''),
        'role', u.role,
        'status', 'active'
      ) order by u.created_at)
      from public.users u
      left join auth.users au on au.id = u.auth_user_id
      where u.company_id = v_company_id
        and not public._app_is_non_production_identity(coalesce(au.email, ''), coalesce(u.full_name, ''))),
      '[]'::jsonb
    ),
    'invitations', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'id', ti.id,
        'email', ti.email,
        'role', ti.role,
        'status', ti.status,
        'created_at', ti.created_at
      ) order by ti.created_at desc)
      from public.team_invitations ti
      where ti.customer_id = v_tenant_id
        and not public._app_is_non_production_identity(coalesce(ti.email, ''), '')),
      '[]'::jsonb
    )
  );
end;
$$;

grant execute on function public.get_customer_team_center() to authenticated;
revoke all on function public.get_customer_team_center() from anon;

-- ---------------------------------------------------------------------------
-- 5) Role / suspend with last-owner containment
-- ---------------------------------------------------------------------------
create or replace function public.update_organization_user_role(
  p_user_id uuid,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_current_role text;
  v_owner_count integer;
begin
  perform public._irp_require_permission('users.update');
  v_org_id := public._mta_require_organization();

  select ou.role into v_current_role
  from public.organization_users ou
  where ou.organization_id = v_org_id and ou.user_id = p_user_id;

  if v_current_role = 'owner' and p_role is distinct from 'owner' then
    select count(*)::int into v_owner_count
    from public.organization_users ou
    where ou.organization_id = v_org_id
      and ou.status = 'active'
      and ou.role = 'owner';
    if coalesce(v_owner_count, 0) <= 1 then
      raise exception 'Cannot demote the last active owner';
    end if;
  end if;

  update public.organization_users
  set role = p_role, updated_at = now()
  where organization_id = v_org_id and user_id = p_user_id;

  perform public._irp_log_identity_event(
    v_org_id,
    'role_changed',
    jsonb_build_object('user_id', p_user_id, 'role', p_role)
  );

  return jsonb_build_object('status', 'ok', 'user_id', p_user_id, 'role', p_role);
end;
$$;

create or replace function public.suspend_organization_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_role text;
  v_owner_count integer;
begin
  perform public._irp_require_permission('users.update');
  v_org_id := public._mta_require_organization();

  select ou.role into v_role
  from public.organization_users ou
  where ou.organization_id = v_org_id and ou.user_id = p_user_id;

  if v_role = 'owner' then
    select count(*)::int into v_owner_count
    from public.organization_users ou
    where ou.organization_id = v_org_id
      and ou.status = 'active'
      and ou.role = 'owner';
    if coalesce(v_owner_count, 0) <= 1 then
      raise exception 'Cannot suspend the last active owner';
    end if;
  end if;

  update public.organization_users
  set status = 'suspended', updated_at = now()
  where organization_id = v_org_id and user_id = p_user_id;

  perform public._irp_log_identity_event(
    v_org_id,
    'user_suspended',
    jsonb_build_object('user_id', p_user_id)
  );

  return jsonb_build_object('status', 'suspended', 'user_id', p_user_id);
end;
$$;

grant execute on function public.update_organization_user_role(uuid, text) to authenticated;
grant execute on function public.suspend_organization_user(uuid) to authenticated;
revoke all on function public.update_organization_user_role(uuid, text) from anon;
revoke all on function public.suspend_organization_user(uuid) from anon;

revoke all on function public._mta_require_organization(uuid) from anon;
revoke all on function public._irp_require_permission(text, uuid) from anon;
revoke all on function public._irp_log_identity_event(uuid, text, jsonb) from anon;
revoke all on function public._mta_create_audit_log(uuid, text, text, uuid, boolean, boolean, text, jsonb) from anon;
revoke all on function public._mta_backfill_memberships(uuid) from anon;
