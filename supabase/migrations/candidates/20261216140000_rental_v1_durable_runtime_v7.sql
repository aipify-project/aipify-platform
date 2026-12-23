-- CANDIDATE ONLY — DO NOT APPLY without exact owner YES.
-- AIPIFY Agent 5 V7 — Rental-specific durable inventory / reservation / maintenance / handover.
-- Requires booking_v2_reservations + booking_v2_* writers already present (shared physical locks).
-- Does NOT reapply Booking overlap or writer SQL. Does NOT open checkout.
-- Feature owner: CUSTOMER APP

begin;

create table if not exists public.rental_v1_assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  asset_key text not null,
  title text not null,
  status text not null check (status in ('draft', 'active', 'maintenance', 'archived')),
  canonical_resource_id text null,
  category text null,
  timezone text not null default 'UTC',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rental_v1_assets_tenant_key_uq unique (tenant_id, asset_key)
);

create index if not exists rental_v1_assets_tenant_status_idx
  on public.rental_v1_assets (tenant_id, status);

alter table public.rental_v1_assets enable row level security;
revoke all on public.rental_v1_assets from public, anon, authenticated;

create table if not exists public.rental_v1_reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  asset_id uuid not null references public.rental_v1_assets (id),
  customer_ref text not null,
  status text not null check (status in (
    'draft', 'requested', 'held', 'pending_approval', 'confirmed',
    'handover_ready', 'in_use', 'return_due', 'returned',
    'maintenance', 'completed', 'cancelled', 'expired', 'extension_conflict'
  )),
  start_at timestamptz not null,
  end_at timestamptz not null,
  timezone text not null default 'UTC',
  hold_expires_at timestamptz null,
  external_payment_status text not null default 'unknown'
    check (external_payment_status in (
      'unknown', 'requested', 'manual_declared', 'provider_verified', 'failed', 'refunded_external'
    )),
  deposit_status text not null default 'unknown'
    check (deposit_status in (
      'unknown', 'requested', 'manual_declared', 'provider_verified', 'failed', 'refunded_external'
    )),
  idempotency_key text not null,
  correlation_id text not null,
  revision integer not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rental_v1_reservations_range_chk check (start_at < end_at),
  constraint rental_v1_reservations_idempotency_uq unique (tenant_id, idempotency_key)
);

create index if not exists rental_v1_reservations_tenant_asset_time_idx
  on public.rental_v1_reservations (tenant_id, asset_id, start_at, end_at)
  where status in ('held', 'pending_approval', 'confirmed', 'handover_ready', 'in_use', 'return_due');

alter table public.rental_v1_reservations enable row level security;
revoke all on public.rental_v1_reservations from public, anon, authenticated;

create table if not exists public.rental_v1_maintenance_blocks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  asset_id uuid not null references public.rental_v1_assets (id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  reason text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint rental_v1_maintenance_range_chk check (start_at < end_at)
);

create index if not exists rental_v1_maintenance_tenant_asset_idx
  on public.rental_v1_maintenance_blocks (tenant_id, asset_id, start_at, end_at)
  where active = true;

alter table public.rental_v1_maintenance_blocks enable row level security;
revoke all on public.rental_v1_maintenance_blocks from public, anon, authenticated;

create table if not exists public.rental_v1_handover_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  reservation_id uuid not null references public.rental_v1_reservations (id),
  event_type text not null check (event_type in (
    'handover_prepared', 'checked_out', 'checked_in', 'condition_noted', 'photo_evidence'
  )),
  notes text not null default '',
  photo_count integer not null default 0 check (photo_count >= 0),
  actor_user_id uuid null,
  created_at timestamptz not null default now()
);

alter table public.rental_v1_handover_events enable row level security;
revoke all on public.rental_v1_handover_events from public, anon, authenticated;

-- Active rental / maintenance overlap for one asset
create or replace function public.rental_v1_asset_busy_exists(
  p_tenant_id uuid,
  p_asset_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_exclude_reservation_id uuid default null
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rental_v1_reservations r
    where r.tenant_id = p_tenant_id
      and r.asset_id = p_asset_id
      and r.status in ('held', 'pending_approval', 'confirmed', 'handover_ready', 'in_use', 'return_due')
      and (p_exclude_reservation_id is null or r.id <> p_exclude_reservation_id)
      and r.start_at < p_end and p_start < r.end_at
  )
  or exists (
    select 1 from public.rental_v1_maintenance_blocks m
    where m.tenant_id = p_tenant_id
      and m.asset_id = p_asset_id
      and m.active = true
      and m.start_at < p_end and p_start < m.end_at
  );
$$;

revoke all on function public.rental_v1_asset_busy_exists(uuid, uuid, timestamptz, timestamptz, uuid)
  from public, anon, authenticated;

create or replace function public.rental_v1_upsert_asset(
  p_asset_key text,
  p_title text,
  p_status text default 'draft',
  p_canonical_resource_id text default null,
  p_category text default null,
  p_timezone text default 'UTC'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_row public.rental_v1_assets%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;
  if nullif(trim(p_asset_key), '') is null or nullif(trim(p_title), '') is null then
    return jsonb_build_object('ok', false, 'code', 'missing_required_fields');
  end if;
  if p_status not in ('draft', 'active', 'maintenance', 'archived') then
    return jsonb_build_object('ok', false, 'code', 'invalid_status');
  end if;

  insert into public.rental_v1_assets (
    tenant_id, asset_key, title, status, canonical_resource_id, category, timezone
  ) values (
    v_tenant, trim(p_asset_key), trim(p_title), p_status,
    nullif(trim(p_canonical_resource_id), ''), nullif(trim(p_category), ''),
    coalesce(nullif(trim(p_timezone), ''), 'UTC')
  )
  on conflict (tenant_id, asset_key) do update set
    title = excluded.title,
    status = excluded.status,
    canonical_resource_id = excluded.canonical_resource_id,
    category = excluded.category,
    timezone = excluded.timezone,
    updated_at = now()
  returning * into v_row;

  return jsonb_build_object('ok', true, 'asset', to_jsonb(v_row));
end;
$$;

revoke all on function public.rental_v1_upsert_asset(text, text, text, text, text, text) from public, anon;
grant execute on function public.rental_v1_upsert_asset(text, text, text, text, text, text) to authenticated;

create or replace function public.rental_v1_hold_reservation(
  p_asset_id uuid,
  p_customer_ref text,
  p_start timestamptz,
  p_end timestamptz,
  p_timezone text,
  p_hold_expires_at timestamptz,
  p_idempotency_key text,
  p_correlation_id text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_asset public.rental_v1_assets%rowtype;
  v_existing public.rental_v1_reservations%rowtype;
  v_row public.rental_v1_reservations%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;
  if p_start is null or p_end is null or p_start >= p_end then
    return jsonb_build_object('ok', false, 'code', 'invalid_range');
  end if;
  if nullif(trim(p_idempotency_key), '') is null or nullif(trim(p_customer_ref), '') is null then
    return jsonb_build_object('ok', false, 'code', 'missing_required_fields');
  end if;

  select * into v_asset from public.rental_v1_assets
  where id = p_asset_id and tenant_id = v_tenant;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'asset_not_found');
  end if;
  if v_asset.status not in ('active') then
    return jsonb_build_object('ok', false, 'code', 'asset_not_bookable', 'status', v_asset.status);
  end if;

  select * into v_existing from public.rental_v1_reservations
  where tenant_id = v_tenant and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.asset_id = p_asset_id and v_existing.start_at = p_start and v_existing.end_at = p_end then
      return jsonb_build_object('ok', true, 'replay', true, 'reservation', to_jsonb(v_existing));
    end if;
    return jsonb_build_object('ok', false, 'code', 'idempotency_conflict');
  end if;

  if public.rental_v1_asset_busy_exists(v_tenant, p_asset_id, p_start, p_end, null) then
    return jsonb_build_object('ok', false, 'code', 'asset_busy');
  end if;

  -- Shared physical lock with Booking when canonical_resource_id is set
  if v_asset.canonical_resource_id is not null
     and to_regprocedure('public.booking_v2_resource_overlap_exists(uuid,text,timestamptz,timestamptz,integer,integer,uuid)') is not null
     and public.booking_v2_resource_overlap_exists(
       v_tenant, v_asset.canonical_resource_id, p_start, p_end, 0, 0, null
     ) then
    return jsonb_build_object('ok', false, 'code', 'cross_product_resource_overlap');
  end if;

  insert into public.rental_v1_reservations (
    tenant_id, asset_id, customer_ref, status, start_at, end_at, timezone,
    hold_expires_at, idempotency_key, correlation_id
  ) values (
    v_tenant, p_asset_id, trim(p_customer_ref), 'held', p_start, p_end,
    coalesce(nullif(trim(p_timezone), ''), v_asset.timezone),
    p_hold_expires_at, trim(p_idempotency_key), coalesce(nullif(trim(p_correlation_id), ''), trim(p_idempotency_key))
  )
  returning * into v_row;

  return jsonb_build_object('ok', true, 'replay', false, 'reservation', to_jsonb(v_row));
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'idempotency_conflict');
end;
$$;

revoke all on function public.rental_v1_hold_reservation(
  uuid, text, timestamptz, timestamptz, text, timestamptz, text, text
) from public, anon;
grant execute on function public.rental_v1_hold_reservation(
  uuid, text, timestamptz, timestamptz, text, timestamptz, text, text
) to authenticated;

create or replace function public.rental_v1_transition_reservation(
  p_reservation_id uuid,
  p_to_status text,
  p_expected_revision integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_row public.rental_v1_reservations%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;

  select * into v_row from public.rental_v1_reservations
  where id = p_reservation_id and tenant_id = v_tenant
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  if v_row.revision <> p_expected_revision then
    return jsonb_build_object('ok', false, 'code', 'revision_conflict', 'revision', v_row.revision);
  end if;
  if p_to_status not in (
    'requested', 'held', 'pending_approval', 'confirmed', 'handover_ready',
    'in_use', 'return_due', 'returned', 'maintenance', 'completed', 'cancelled', 'expired', 'extension_conflict'
  ) then
    return jsonb_build_object('ok', false, 'code', 'invalid_status');
  end if;

  update public.rental_v1_reservations
    set status = p_to_status, revision = revision + 1, updated_at = now()
    where id = v_row.id
    returning * into v_row;

  return jsonb_build_object('ok', true, 'reservation', to_jsonb(v_row));
end;
$$;

revoke all on function public.rental_v1_transition_reservation(uuid, text, integer) from public, anon;
grant execute on function public.rental_v1_transition_reservation(uuid, text, integer) to authenticated;

create or replace function public.rental_v1_record_handover_event(
  p_reservation_id uuid,
  p_event_type text,
  p_notes text default '',
  p_photo_count integer default 0
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_res public.rental_v1_reservations%rowtype;
  v_ev public.rental_v1_handover_events%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;
  select * into v_res from public.rental_v1_reservations
  where id = p_reservation_id and tenant_id = v_tenant;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  if p_event_type not in ('handover_prepared', 'checked_out', 'checked_in', 'condition_noted', 'photo_evidence') then
    return jsonb_build_object('ok', false, 'code', 'invalid_event');
  end if;

  insert into public.rental_v1_handover_events (
    tenant_id, reservation_id, event_type, notes, photo_count, actor_user_id
  ) values (
    v_tenant, p_reservation_id, p_event_type, coalesce(p_notes, ''),
    greatest(coalesce(p_photo_count, 0), 0),
    (select id from public.users where auth_user_id = auth.uid() limit 1)
  )
  returning * into v_ev;

  return jsonb_build_object('ok', true, 'event', to_jsonb(v_ev));
end;
$$;

revoke all on function public.rental_v1_record_handover_event(uuid, text, text, integer) from public, anon;
grant execute on function public.rental_v1_record_handover_event(uuid, text, text, integer) to authenticated;

create or replace function public.rental_v1_add_maintenance_block(
  p_asset_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_reason text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_asset public.rental_v1_assets%rowtype;
  v_row public.rental_v1_maintenance_blocks%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;
  if p_start is null or p_end is null or p_start >= p_end then
    return jsonb_build_object('ok', false, 'code', 'invalid_range');
  end if;
  select * into v_asset from public.rental_v1_assets where id = p_asset_id and tenant_id = v_tenant;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'asset_not_found');
  end if;

  insert into public.rental_v1_maintenance_blocks (tenant_id, asset_id, start_at, end_at, reason)
  values (v_tenant, p_asset_id, p_start, p_end, coalesce(p_reason, ''))
  returning * into v_row;

  update public.rental_v1_assets
    set status = 'maintenance', updated_at = now()
    where id = p_asset_id and tenant_id = v_tenant and status = 'active';

  return jsonb_build_object('ok', true, 'block', to_jsonb(v_row));
end;
$$;

revoke all on function public.rental_v1_add_maintenance_block(uuid, timestamptz, timestamptz, text) from public, anon;
grant execute on function public.rental_v1_add_maintenance_block(uuid, timestamptz, timestamptz, text) to authenticated;

create or replace function public.rental_v1_list_calendar_blocks(
  p_from timestamptz,
  p_to timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;
  if p_from is null or p_to is null or p_from >= p_to then
    return jsonb_build_object('ok', false, 'code', 'invalid_range');
  end if;

  return jsonb_build_object(
    'ok', true,
    'evidence_source', 'durable_sql',
    'blocks', coalesce((
      select jsonb_agg(x order by (x->>'start_at'))
      from (
        select jsonb_build_object(
          'source', 'rental',
          'kind', 'reservation',
          'id', r.id,
          'asset_id', r.asset_id,
          'canonical_resource_id', a.canonical_resource_id,
          'status', r.status,
          'start_at', r.start_at,
          'end_at', r.end_at,
          'title', a.title
        ) as x
        from public.rental_v1_reservations r
        join public.rental_v1_assets a on a.id = r.asset_id
        where r.tenant_id = v_tenant
          and r.status in ('held', 'pending_approval', 'confirmed', 'handover_ready', 'in_use', 'return_due')
          and r.start_at < p_to and p_from < r.end_at
        union all
        select jsonb_build_object(
          'source', 'rental',
          'kind', 'maintenance',
          'id', m.id,
          'asset_id', m.asset_id,
          'canonical_resource_id', a.canonical_resource_id,
          'status', 'maintenance',
          'start_at', m.start_at,
          'end_at', m.end_at,
          'title', a.title
        )
        from public.rental_v1_maintenance_blocks m
        join public.rental_v1_assets a on a.id = m.asset_id
        where m.tenant_id = v_tenant and m.active = true
          and m.start_at < p_to and p_from < m.end_at
      ) s
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.rental_v1_list_calendar_blocks(timestamptz, timestamptz) from public, anon;
grant execute on function public.rental_v1_list_calendar_blocks(timestamptz, timestamptz) to authenticated;

comment on table public.rental_v1_assets is
  'Agent 5 V7 rental durable inventory — apply only after owner YES; no LIVE entitlement claim.';

commit;
