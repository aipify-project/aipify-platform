-- AIPIFY Staging TCM Seller Groups Core V1
-- Status: NOT APPLIED · requires YES_APPLY_STAGING_TCM_SELLER_GROUPS_CORE_V1
-- Target: staging:auedugihkduoaikfusqe
-- production=forbidden under this Staging token
--
-- Additive Communication Core for tenant_commercial seller groups.
-- Membership SoT remains sales_partner_program_memberships (no parallel seller register).
-- Program SoT: sales_partner_programs via _tcm_require_program (tenant_commercial + active).
-- Admin SoT: _tcm_is_tenant_admin(owner_tenant_id, _mta_app_user_id()).
-- Does NOT enable email/push. Does NOT mass-send. Does NOT touch CSP plane.
--
-- Preflight deps (must exist):
--   public._tcm_require_program(uuid)
--   public._tcm_is_tenant_admin(uuid, uuid)
--   public._mta_app_user_id()
--   public.sales_partner_program_memberships
--   public.sales_partner_programs
--
-- Recovery (non-destructive): revoke/drop RPCs only; retain tables + audit history.
-- DROP TABLE requires separate owner YES.

create table if not exists public.tcm_seller_groups (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.sales_partner_programs (id) on delete restrict,
  owner_tenant_id uuid not null,
  name text not null,
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by_user_id uuid not null,
  created_by_auth_user_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tcm_seller_groups_name_len check (char_length(trim(name)) between 1 and 120)
);

create unique index if not exists tcm_seller_groups_program_name_uidx
  on public.tcm_seller_groups (program_id, lower(trim(name)))
  where status = 'active';

create index if not exists tcm_seller_groups_program_status_idx
  on public.tcm_seller_groups (program_id, status, updated_at desc);

create table if not exists public.tcm_seller_group_members (
  group_id uuid not null references public.tcm_seller_groups (id) on delete restrict,
  seller_user_id uuid not null,
  added_by_user_id uuid not null,
  added_at timestamptz not null default now(),
  primary key (group_id, seller_user_id)
);

create index if not exists tcm_seller_group_members_seller_idx
  on public.tcm_seller_group_members (seller_user_id, group_id);

create table if not exists public.tcm_seller_group_audit_logs (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  group_id uuid references public.tcm_seller_groups (id) on delete set null,
  event_type text not null,
  summary text not null default '',
  actor_user_id uuid,
  actor_auth_user_id uuid,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tcm_seller_group_audit_program_idx
  on public.tcm_seller_group_audit_logs (program_id, created_at desc);

alter table public.tcm_seller_groups enable row level security;
alter table public.tcm_seller_groups force row level security;
alter table public.tcm_seller_group_members enable row level security;
alter table public.tcm_seller_group_members force row level security;
alter table public.tcm_seller_group_audit_logs enable row level security;
alter table public.tcm_seller_group_audit_logs force row level security;

revoke all on table public.tcm_seller_groups from public, anon, authenticated;
revoke all on table public.tcm_seller_group_members from public, anon, authenticated;
revoke all on table public.tcm_seller_group_audit_logs from public, anon, authenticated;

create or replace function public._tcm_seller_group_log(
  p_program_id uuid,
  p_owner_tenant_id uuid,
  p_group_id uuid,
  p_event_type text,
  p_summary text,
  p_context jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.tcm_seller_group_audit_logs (
    program_id, owner_tenant_id, group_id, event_type, summary,
    actor_user_id, actor_auth_user_id, context
  ) values (
    p_program_id,
    p_owner_tenant_id,
    p_group_id,
    p_event_type,
    left(coalesce(p_summary, ''), 500),
    public._mta_app_user_id(),
    auth.uid(),
    coalesce(p_context, '{}'::jsonb)
  );
end;
$$;

create or replace function public._tcm_seller_is_active_member(
  p_program_id uuid,
  p_seller_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.sales_partner_program_memberships m
    where m.program_id = p_program_id
      and m.seller_user_id = p_seller_user_id
      and m.role = 'seller'
      and m.status = 'active'
  );
$$;

-- ---------------------------------------------------------------------------
-- Admin RPCs
-- ---------------------------------------------------------------------------
create or replace function public.tcm_create_seller_group(
  p_program_id uuid,
  p_name text,
  p_description text default ''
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
  v_name text := left(trim(coalesce(p_name, '')), 120);
  v_id uuid;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if char_length(v_name) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;
  begin
    v_p := public._tcm_require_program(p_program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  if not public._tcm_is_tenant_admin(v_p.owner_tenant_id, v_actor) then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_admin');
  end if;

  insert into public.tcm_seller_groups (
    program_id, owner_tenant_id, name, description,
    created_by_user_id, created_by_auth_user_id
  ) values (
    v_p.id, v_p.owner_tenant_id, v_name, left(coalesce(p_description, ''), 500),
    v_actor, v_auth
  ) returning id into v_id;

  perform public._tcm_seller_group_log(
    v_p.id, v_p.owner_tenant_id, v_id, 'group_created', 'Seller group created',
    jsonb_build_object('name', v_name)
  );

  return jsonb_build_object('ok', true, 'id', v_id, 'name', v_name, 'member_count', 0);
end;
$$;

create or replace function public.tcm_update_seller_group(
  p_group_id uuid,
  p_name text default null,
  p_description text default null,
  p_status text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_g public.tcm_seller_groups%rowtype;
  v_p public.sales_partner_programs%rowtype;
  v_name text;
  v_status text;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  select * into v_g from public.tcm_seller_groups where id = p_group_id;
  if v_g.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  begin
    v_p := public._tcm_require_program(v_g.program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  if v_p.owner_tenant_id is distinct from v_g.owner_tenant_id
     or not public._tcm_is_tenant_admin(v_g.owner_tenant_id, v_actor) then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_admin');
  end if;

  v_name := case
    when p_name is null then v_g.name
    else left(trim(p_name), 120)
  end;
  if char_length(v_name) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;
  v_status := coalesce(nullif(trim(p_status), ''), v_g.status);
  if v_status not in ('active', 'archived') then
    return jsonb_build_object('ok', false, 'error', 'invalid_status');
  end if;

  update public.tcm_seller_groups set
    name = v_name,
    description = case when p_description is null then description else left(p_description, 500) end,
    status = v_status,
    updated_at = now()
  where id = v_g.id;

  perform public._tcm_seller_group_log(
    v_g.program_id, v_g.owner_tenant_id, v_g.id, 'group_updated', 'Seller group updated',
    jsonb_build_object('name', v_name, 'status', v_status)
  );

  return jsonb_build_object('ok', true, 'id', v_g.id, 'name', v_name, 'status', v_status);
end;
$$;

create or replace function public.tcm_add_seller_group_members(
  p_group_id uuid,
  p_seller_user_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_g public.tcm_seller_groups%rowtype;
  v_p public.sales_partner_programs%rowtype;
  v_id uuid;
  v_added integer := 0;
  v_skipped integer := 0;
  v_rowcount integer := 0;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  select * into v_g from public.tcm_seller_groups where id = p_group_id;
  if v_g.id is null or v_g.status <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  begin
    v_p := public._tcm_require_program(v_g.program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  if not public._tcm_is_tenant_admin(v_g.owner_tenant_id, v_actor) then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_admin');
  end if;

  foreach v_id in array coalesce(p_seller_user_ids, array[]::uuid[])
  loop
    if v_id is null or not public._tcm_seller_is_active_member(v_g.program_id, v_id) then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    insert into public.tcm_seller_group_members (group_id, seller_user_id, added_by_user_id)
    values (v_g.id, v_id, v_actor)
    on conflict do nothing;
    get diagnostics v_rowcount = row_count;
    if v_rowcount > 0 then
      v_added := v_added + 1;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  perform public._tcm_seller_group_log(
    v_g.program_id, v_g.owner_tenant_id, v_g.id, 'members_added', 'Sellers added to group',
    jsonb_build_object('added', v_added, 'skipped', v_skipped)
  );

  return jsonb_build_object('ok', true, 'id', v_g.id, 'added', v_added, 'skipped', v_skipped);
end;
$$;

create or replace function public.tcm_remove_seller_group_members(
  p_group_id uuid,
  p_seller_user_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_g public.tcm_seller_groups%rowtype;
  v_removed integer := 0;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  select * into v_g from public.tcm_seller_groups where id = p_group_id;
  if v_g.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  begin
    perform public._tcm_require_program(v_g.program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  if not public._tcm_is_tenant_admin(v_g.owner_tenant_id, v_actor) then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_admin');
  end if;

  with d as (
    delete from public.tcm_seller_group_members
    where group_id = v_g.id
      and seller_user_id = any(coalesce(p_seller_user_ids, array[]::uuid[]))
    returning 1
  )
  select count(*)::int into v_removed from d;

  perform public._tcm_seller_group_log(
    v_g.program_id, v_g.owner_tenant_id, v_g.id, 'members_removed', 'Sellers removed from group',
    jsonb_build_object('removed', v_removed)
  );

  return jsonb_build_object('ok', true, 'id', v_g.id, 'removed', v_removed);
end;
$$;

create or replace function public.tcm_list_seller_groups(
  p_program_id uuid,
  p_include_archived boolean default false,
  p_search text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_p public.sales_partner_programs%rowtype;
  v_q text := lower(trim(coalesce(p_search, '')));
  v_items jsonb;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  begin
    v_p := public._tcm_require_program(p_program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  if not public._tcm_is_tenant_admin(v_p.owner_tenant_id, v_actor) then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_admin');
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'description', g.description,
      'status', g.status,
      'member_count', coalesce(mc.cnt, 0),
      'updated_at', g.updated_at
    )
    order by g.name
  ), '[]'::jsonb)
  into v_items
  from public.tcm_seller_groups g
  left join lateral (
    select count(*)::int as cnt
    from public.tcm_seller_group_members m
    join public.sales_partner_program_memberships spm
      on spm.program_id = g.program_id
     and spm.seller_user_id = m.seller_user_id
     and spm.role = 'seller'
     and spm.status = 'active'
    where m.group_id = g.id
  ) mc on true
  where g.program_id = v_p.id
    and g.owner_tenant_id = v_p.owner_tenant_id
    and (p_include_archived or g.status = 'active')
    and (v_q = '' or lower(g.name) like '%' || v_q || '%' or lower(g.description) like '%' || v_q || '%');

  return jsonb_build_object('ok', true, 'program_id', v_p.id, 'groups', v_items);
end;
$$;

create or replace function public.tcm_list_seller_group_members(
  p_group_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_g public.tcm_seller_groups%rowtype;
  v_items jsonb;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  select * into v_g from public.tcm_seller_groups where id = p_group_id;
  if v_g.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  begin
    perform public._tcm_require_program(v_g.program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  if not public._tcm_is_tenant_admin(v_g.owner_tenant_id, v_actor) then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_admin');
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'seller_user_id', m.seller_user_id,
      'membership_status', spm.status,
      'eligible', (spm.status = 'active' and spm.role = 'seller'),
      'added_at', m.added_at
    )
    order by m.added_at
  ), '[]'::jsonb)
  into v_items
  from public.tcm_seller_group_members m
  left join public.sales_partner_program_memberships spm
    on spm.program_id = v_g.program_id
   and spm.seller_user_id = m.seller_user_id
  where m.group_id = v_g.id;

  return jsonb_build_object(
    'ok', true,
    'id', v_g.id,
    'name', v_g.name,
    'members', v_items,
    'member_count', jsonb_array_length(v_items)
  );
end;
$$;

-- Resolve composer recipients: individual sellers + groups, deduped, active-only.
create or replace function public.tcm_resolve_message_recipients(
  p_program_id uuid,
  p_seller_user_ids uuid[] default array[]::uuid[],
  p_group_ids uuid[] default array[]::uuid[]
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_auth uuid := auth.uid();
  v_actor uuid := public._mta_app_user_id();
  v_p public.sales_partner_programs%rowtype;
  v_recipients uuid[];
  v_excluded integer := 0;
begin
  if v_auth is null or v_actor is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  begin
    v_p := public._tcm_require_program(p_program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  if not public._tcm_is_tenant_admin(v_p.owner_tenant_id, v_actor) then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_admin');
  end if;

  with raw as (
    select distinct x.seller_user_id
    from (
      select unnest(coalesce(p_seller_user_ids, array[]::uuid[])) as seller_user_id
      union all
      select m.seller_user_id
      from public.tcm_seller_group_members m
      join public.tcm_seller_groups g on g.id = m.group_id
      where g.program_id = v_p.id
        and g.owner_tenant_id = v_p.owner_tenant_id
        and g.status = 'active'
        and g.id = any(coalesce(p_group_ids, array[]::uuid[]))
    ) x
    where x.seller_user_id is not null
  ),
  classified as (
    select
      r.seller_user_id,
      public._tcm_seller_is_active_member(v_p.id, r.seller_user_id) as eligible
    from raw r
  )
  select
    coalesce(array_agg(seller_user_id) filter (where eligible), array[]::uuid[]),
    coalesce(count(*) filter (where not eligible), 0)::int
  into v_recipients, v_excluded
  from classified;

  return jsonb_build_object(
    'ok', true,
    'program_id', v_p.id,
    'recipients', to_jsonb(coalesce(v_recipients, array[]::uuid[])),
    'recipient_count', coalesce(cardinality(v_recipients), 0),
    'excluded_count', v_excluded,
    'mass_send', false,
    'email', false,
    'note', 'Recipients are deduplicated and limited to active authorised sellers in this programme.'
  );
end;
$$;

revoke all on function public._tcm_seller_group_log(uuid, uuid, uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public._tcm_seller_is_active_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public.tcm_create_seller_group(uuid, text, text) from public, anon;
revoke all on function public.tcm_update_seller_group(uuid, text, text, text) from public, anon;
revoke all on function public.tcm_add_seller_group_members(uuid, uuid[]) from public, anon;
revoke all on function public.tcm_remove_seller_group_members(uuid, uuid[]) from public, anon;
revoke all on function public.tcm_list_seller_groups(uuid, boolean, text) from public, anon;
revoke all on function public.tcm_list_seller_group_members(uuid) from public, anon;
revoke all on function public.tcm_resolve_message_recipients(uuid, uuid[], uuid[]) from public, anon;

grant execute on function public.tcm_create_seller_group(uuid, text, text) to authenticated;
grant execute on function public.tcm_update_seller_group(uuid, text, text, text) to authenticated;
grant execute on function public.tcm_add_seller_group_members(uuid, uuid[]) to authenticated;
grant execute on function public.tcm_remove_seller_group_members(uuid, uuid[]) to authenticated;
grant execute on function public.tcm_list_seller_groups(uuid, boolean, text) to authenticated;
grant execute on function public.tcm_list_seller_group_members(uuid) to authenticated;
grant execute on function public.tcm_resolve_message_recipients(uuid, uuid[], uuid[]) to authenticated;
