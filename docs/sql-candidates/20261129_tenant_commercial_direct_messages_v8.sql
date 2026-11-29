-- SQL CANDIDATE — NOT APPLIED — REQUIRES SEPARATE OWNER YES
-- Token suggestion: YES_TENANT_COMMERCIAL_DIRECT_MESSAGES_V8
-- ENV=production PROJECT_REF=qbcqoixhrvhnuwphefvw (Staging auedugihkduoaikfusqe first if desired)
--
-- Tenant-commercial direct messages (tenant admin <-> own program sellers).
-- NEVER touch csp_partner_messages / CSP plane / ledger.
-- Membership SoT: sales_partner_program_memberships
-- Program SoT: sales_partner_programs.kind = tenant_commercial AND active
-- Admin SoT: organization_users (owner|administrator) for program.owner_tenant_id
-- Actor id for membership + folders: public._mta_app_user_id() (= users.id)
-- created_by_auth_user_id: auth.uid() for audit parity with CSP
-- delivery_status starts at recorded — never fake delivered/read
-- No hard delete; archive/trash via per-user folder state only
--
-- Rollback:
--   drop function public.tcm_program_message_unread_count(uuid);
--   drop function public.tcm_restore_program_message_folder(uuid[], text);
--   drop function public.tcm_set_program_message_folder(uuid[], text);
--   drop function public.tcm_mark_program_message_read(uuid);
--   drop function public.tcm_list_program_messages(uuid, integer, text);
--   drop function public.tcm_send_program_message(uuid, uuid, text, text, text, text);
--   drop function public._tcm_require_program(uuid);
--   -- Tables retained unless owner explicitly approves DROP (preserve history).

create table if not exists public.tcm_program_messages (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.sales_partner_programs(id) on delete restrict,
  owner_tenant_id uuid not null,
  seller_user_id uuid not null,
  direction text not null check (direction in ('admin_to_seller', 'seller_to_admin')),
  subject text,
  body text not null,
  delivery_status text not null default 'recorded'
    check (delivery_status in ('recorded', 'delivered', 'read', 'unknown')),
  created_by_auth_user_id uuid not null,
  created_by_user_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  idempotency_key text,
  metadata jsonb not null default '{}'::jsonb
);

create unique index if not exists tcm_program_messages_idempotency_uidx
  on public.tcm_program_messages (program_id, created_by_user_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists tcm_program_messages_program_seller_idx
  on public.tcm_program_messages (program_id, seller_user_id, created_at desc);

create table if not exists public.tcm_program_message_user_state (
  message_id uuid not null references public.tcm_program_messages(id) on delete restrict,
  user_id uuid not null,
  folder text not null check (folder in ('inbox', 'sent', 'archive', 'trash')),
  updated_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create index if not exists tcm_program_message_user_state_user_folder_idx
  on public.tcm_program_message_user_state (user_id, folder, updated_at desc);

alter table public.tcm_program_messages enable row level security;
alter table public.tcm_program_messages force row level security;
alter table public.tcm_program_message_user_state enable row level security;
alter table public.tcm_program_message_user_state force row level security;
revoke all on table public.tcm_program_messages from public, anon, authenticated;
revoke all on table public.tcm_program_message_user_state from public, anon, authenticated;

create or replace function public._tcm_require_program(p_program_id uuid)
returns public.sales_partner_programs
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_p public.sales_partner_programs%rowtype;
begin
  select * into v_p from public.sales_partner_programs where id = p_program_id;
  if v_p.id is null then
    raise exception 'program_not_found';
  end if;
  if v_p.kind is distinct from 'tenant_commercial' or coalesce(v_p.active, false) is not true then
    raise exception 'csp_plane_forbidden';
  end if;
  return v_p;
end;
$$;

create or replace function public._tcm_is_tenant_admin(p_org_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_users ou
    where ou.organization_id = p_org_id
      and ou.user_id = p_user_id
      and ou.status = 'active'
      and ou.role in ('owner', 'administrator')
  );
$$;

create or replace function public.tcm_send_program_message(
  p_program_id uuid,
  p_seller_user_id uuid,
  p_direction text,
  p_body text,
  p_subject text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_p public.sales_partner_programs%rowtype;
  v_body text := left(trim(coalesce(p_body, '')), 5000);
  v_dir text := nullif(trim(coalesce(p_direction, '')), '');
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_existing uuid;
  v_msg_id uuid;
  v_member_ok boolean := false;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if char_length(v_body) < 1 then
    return jsonb_build_object('found', false, 'error', 'empty_body');
  end if;
  if v_dir is null or v_dir not in ('admin_to_seller', 'seller_to_admin') then
    return jsonb_build_object('found', false, 'error', 'invalid_direction');
  end if;
  if p_seller_user_id is null or p_program_id is null then
    return jsonb_build_object('found', false, 'error', 'invalid_argument');
  end if;

  begin
    v_p := public._tcm_require_program(p_program_id);
  exception
    when others then
      return jsonb_build_object('found', false, 'error', sqlerrm);
  end;

  select exists (
    select 1 from public.sales_partner_program_memberships m
    where m.program_id = v_p.id
      and m.seller_user_id = p_seller_user_id
      and m.status = 'active'
  ) into v_member_ok;
  if not v_member_ok then
    return jsonb_build_object('found', false, 'error', 'unauthorized_seller');
  end if;

  if v_dir = 'admin_to_seller' then
    if not public._tcm_is_tenant_admin(v_p.owner_tenant_id, v_actor) then
      return jsonb_build_object('found', false, 'error', 'unauthorized_admin');
    end if;
  else
    if p_seller_user_id is distinct from v_actor then
      return jsonb_build_object('found', false, 'error', 'unauthorized_seller');
    end if;
  end if;

  if v_key is not null then
    select id into v_existing
    from public.tcm_program_messages
    where program_id = v_p.id
      and created_by_user_id = v_actor
      and idempotency_key = v_key
    limit 1;
    if v_existing is not null then
      return jsonb_build_object(
        'found', true,
        'idempotent', true,
        'id', v_existing,
        'delivery_status', 'recorded',
        'email', false,
        'mass_send', false
      );
    end if;
  end if;

  insert into public.tcm_program_messages (
    program_id, owner_tenant_id, seller_user_id, direction, subject, body,
    delivery_status, created_by_auth_user_id, created_by_user_id, idempotency_key
  ) values (
    v_p.id, v_p.owner_tenant_id, p_seller_user_id, v_dir,
    nullif(trim(coalesce(p_subject, '')), ''),
    v_body, 'recorded', v_auth, v_actor, v_key
  ) returning id into v_msg_id;

  insert into public.tcm_program_message_user_state (message_id, user_id, folder)
  values (v_msg_id, v_actor, 'sent')
  on conflict do nothing;

  if v_dir = 'admin_to_seller' then
    insert into public.tcm_program_message_user_state (message_id, user_id, folder)
    values (v_msg_id, p_seller_user_id, 'inbox')
    on conflict do nothing;
  else
    insert into public.tcm_program_message_user_state (message_id, user_id, folder)
    select v_msg_id, ou.user_id, 'inbox'
    from public.organization_users ou
    where ou.organization_id = v_p.owner_tenant_id
      and ou.status = 'active'
      and ou.role in ('owner', 'administrator')
      and ou.user_id is distinct from v_actor
    on conflict do nothing;
  end if;

  return jsonb_build_object(
    'found', true,
    'id', v_msg_id,
    'delivery_status', 'recorded',
    'email', false,
    'mass_send', false
  );
end;
$$;

create or replace function public.tcm_list_program_messages(
  p_program_id uuid,
  p_limit integer default 50,
  p_folder text default 'inbox'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := public._mta_app_user_id();
  v_p public.sales_partner_programs%rowtype;
  v_folder text := coalesce(nullif(trim(p_folder), ''), 'inbox');
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_allowed boolean := false;
begin
  if auth.uid() is null or v_actor is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if v_folder not in ('inbox', 'sent', 'archive', 'trash') then
    return jsonb_build_object('found', false, 'error', 'invalid_folder');
  end if;

  begin
    v_p := public._tcm_require_program(p_program_id);
  exception
    when others then
      return jsonb_build_object('found', false, 'error', sqlerrm);
  end;

  v_allowed := exists (
    select 1 from public.sales_partner_program_memberships m
    where m.program_id = v_p.id and m.seller_user_id = v_actor and m.status = 'active'
  ) or public._tcm_is_tenant_admin(v_p.owner_tenant_id, v_actor);

  if not v_allowed then
    return jsonb_build_object('found', false, 'error', 'forbidden');
  end if;

  return jsonb_build_object(
    'found', true,
    'folder', v_folder,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'program_id', m.program_id,
        'seller_user_id', m.seller_user_id,
        'direction', m.direction,
        'subject', m.subject,
        'body', m.body,
        'delivery_status', m.delivery_status,
        'created_at', m.created_at,
        'read_at', m.read_at
      ) order by m.created_at desc)
      from (
        select m.*
        from public.tcm_program_messages m
        join public.tcm_program_message_user_state s
          on s.message_id = m.id and s.user_id = v_actor and s.folder = v_folder
        where m.program_id = v_p.id
        order by m.created_at desc
        limit v_limit
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.tcm_mark_program_message_read(p_message_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := public._mta_app_user_id();
  v_m public.tcm_program_messages%rowtype;
begin
  if auth.uid() is null or v_actor is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  select * into v_m from public.tcm_program_messages where id = p_message_id;
  if v_m.id is null then
    return jsonb_build_object('found', false, 'error', 'not_found');
  end if;
  if not exists (
    select 1 from public.tcm_program_message_user_state s
    where s.message_id = v_m.id and s.user_id = v_actor
  ) then
    return jsonb_build_object('found', false, 'error', 'forbidden');
  end if;
  if v_m.created_by_user_id = v_actor then
    return jsonb_build_object('found', true, 'delivery_status', v_m.delivery_status);
  end if;
  update public.tcm_program_messages
  set delivery_status = 'read',
      read_at = coalesce(read_at, now())
  where id = v_m.id;
  return jsonb_build_object('found', true, 'delivery_status', 'read');
end;
$$;

create or replace function public.tcm_set_program_message_folder(
  p_message_ids uuid[],
  p_folder text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := public._mta_app_user_id();
  v_folder text := nullif(trim(coalesce(p_folder, '')), '');
  v_id uuid;
  v_ok integer := 0;
begin
  if auth.uid() is null or v_actor is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if v_folder is null or v_folder not in ('inbox', 'sent', 'archive', 'trash') then
    return jsonb_build_object('found', false, 'error', 'invalid_folder');
  end if;
  if p_message_ids is null or cardinality(p_message_ids) = 0 then
    return jsonb_build_object('found', false, 'error', 'message_ids_required');
  end if;
  foreach v_id in array p_message_ids loop
    if exists (
      select 1 from public.tcm_program_message_user_state s
      where s.message_id = v_id and s.user_id = v_actor
    ) then
      update public.tcm_program_message_user_state
      set folder = v_folder, updated_at = now()
      where message_id = v_id and user_id = v_actor;
      v_ok := v_ok + 1;
    end if;
  end loop;
  return jsonb_build_object('found', true, 'updated', v_ok);
end;
$$;

create or replace function public.tcm_restore_program_message_folder(
  p_message_ids uuid[],
  p_folder text default 'inbox'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.tcm_set_program_message_folder(
    p_message_ids,
    coalesce(nullif(trim(p_folder), ''), 'inbox')
  );
end;
$$;

create or replace function public.tcm_program_message_unread_count(p_program_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := public._mta_app_user_id();
  v_count integer;
  v_p public.sales_partner_programs%rowtype;
  v_allowed boolean := false;
begin
  if auth.uid() is null or v_actor is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized', 'unread_count', null);
  end if;

  begin
    v_p := public._tcm_require_program(p_program_id);
  exception
    when others then
      return jsonb_build_object('found', false, 'error', sqlerrm, 'unread_count', null);
  end;

  v_allowed := exists (
    select 1 from public.sales_partner_program_memberships m
    where m.program_id = v_p.id and m.seller_user_id = v_actor and m.status = 'active'
  ) or public._tcm_is_tenant_admin(v_p.owner_tenant_id, v_actor);

  if not v_allowed then
    return jsonb_build_object('found', false, 'error', 'forbidden', 'unread_count', null);
  end if;

  select count(*)::integer into v_count
  from public.tcm_program_messages m
  join public.tcm_program_message_user_state s
    on s.message_id = m.id and s.user_id = v_actor and s.folder = 'inbox'
  where m.program_id = p_program_id
    and m.created_by_user_id is distinct from v_actor
    and m.read_at is null;

  return jsonb_build_object('found', true, 'unread_count', v_count);
end;
$$;

revoke all on function public._tcm_require_program(uuid) from public, anon, authenticated;
revoke all on function public._tcm_is_tenant_admin(uuid, uuid) from public, anon, authenticated;
revoke all on function public.tcm_send_program_message(uuid, uuid, text, text, text, text) from public, anon;
revoke all on function public.tcm_list_program_messages(uuid, integer, text) from public, anon;
revoke all on function public.tcm_mark_program_message_read(uuid) from public, anon;
revoke all on function public.tcm_set_program_message_folder(uuid[], text) from public, anon;
revoke all on function public.tcm_restore_program_message_folder(uuid[], text) from public, anon;
revoke all on function public.tcm_program_message_unread_count(uuid) from public, anon;

grant execute on function public.tcm_send_program_message(uuid, uuid, text, text, text, text) to authenticated, service_role;
grant execute on function public.tcm_list_program_messages(uuid, integer, text) to authenticated, service_role;
grant execute on function public.tcm_mark_program_message_read(uuid) to authenticated, service_role;
grant execute on function public.tcm_set_program_message_folder(uuid[], text) to authenticated, service_role;
grant execute on function public.tcm_restore_program_message_folder(uuid[], text) to authenticated, service_role;
grant execute on function public.tcm_program_message_unread_count(uuid) to authenticated, service_role;
