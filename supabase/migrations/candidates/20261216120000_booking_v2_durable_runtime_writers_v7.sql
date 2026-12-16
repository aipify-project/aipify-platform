-- CANDIDATE ONLY — DO NOT APPLY without exact owner YES.
-- AIPIFY Agent 5 V7 — durable reservation writers for booking_v2_reservations.
-- Requires booking_v2_reservations already present (V6 overlap safety).
-- Feature owner: CUSTOMER APP
-- Does not alter sealed overlap forward bytes; additive RPCs only.
-- Preserves: no grants on booking_v2_reservations to public/anon/authenticated.

begin;

-- Resource-range overlap helper (mirrors staff helper; client EXECUTE revoked).
create or replace function public.booking_v2_resource_overlap_exists(
  p_tenant_id uuid,
  p_resource_id text,
  p_start timestamptz,
  p_end timestamptz,
  p_buffer_before integer,
  p_buffer_after integer,
  p_exclude_id uuid default null
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.booking_v2_reservations r
    where r.tenant_id = p_tenant_id
      and r.resource_id is not distinct from p_resource_id
      and r.status in ('hold', 'pending_payment', 'confirmed')
      and (p_exclude_id is null or r.id <> p_exclude_id)
      and (r.start_at - make_interval(mins => r.buffer_before_minutes))
          < (p_end + make_interval(mins => greatest(p_buffer_after, 0)))
      and (p_start - make_interval(mins => greatest(p_buffer_before, 0)))
          < (r.end_at + make_interval(mins => r.buffer_after_minutes))
  );
$$;

revoke all on function public.booking_v2_resource_overlap_exists(uuid, text, timestamptz, timestamptz, integer, integer, uuid)
  from public, anon, authenticated;

-- Hold reservation (idempotent). Tenant from auth context only.
create or replace function public.booking_v2_hold_reservation(
  p_service_id text,
  p_staff_id text,
  p_resource_id text,
  p_customer_ref text,
  p_start timestamptz,
  p_end timestamptz,
  p_buffer_before integer,
  p_buffer_after integer,
  p_timezone text,
  p_hold_expires_at timestamptz,
  p_idempotency_key text,
  p_correlation_id text,
  p_payment_required boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_existing public.booking_v2_reservations%rowtype;
  v_row public.booking_v2_reservations%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;
  if p_start is null or p_end is null or p_start >= p_end then
    return jsonb_build_object('ok', false, 'code', 'invalid_range');
  end if;
  if nullif(trim(p_idempotency_key), '') is null or nullif(trim(p_correlation_id), '') is null then
    return jsonb_build_object('ok', false, 'code', 'missing_idempotency');
  end if;
  if nullif(trim(p_service_id), '') is null or nullif(trim(p_customer_ref), '') is null then
    return jsonb_build_object('ok', false, 'code', 'missing_required_fields');
  end if;

  select * into v_existing
  from public.booking_v2_reservations
  where tenant_id = v_tenant and idempotency_key = p_idempotency_key;

  if found then
    if v_existing.service_id = p_service_id
       and v_existing.start_at = p_start
       and v_existing.end_at = p_end then
      return jsonb_build_object(
        'ok', true,
        'replay', true,
        'reservation', to_jsonb(v_existing)
      );
    end if;
    return jsonb_build_object('ok', false, 'code', 'idempotency_conflict');
  end if;

  if p_staff_id is not null and public.booking_v2_staff_overlap_exists(
    v_tenant, p_staff_id, p_start, p_end,
    coalesce(p_buffer_before, 0), coalesce(p_buffer_after, 0), null
  ) then
    return jsonb_build_object('ok', false, 'code', 'staff_overlap');
  end if;

  if p_resource_id is not null and public.booking_v2_resource_overlap_exists(
    v_tenant, p_resource_id, p_start, p_end,
    coalesce(p_buffer_before, 0), coalesce(p_buffer_after, 0), null
  ) then
    return jsonb_build_object('ok', false, 'code', 'resource_overlap');
  end if;

  insert into public.booking_v2_reservations (
    tenant_id, service_id, staff_id, resource_id, customer_ref, status,
    start_at, end_at, buffer_before_minutes, buffer_after_minutes, timezone,
    hold_expires_at, payment_required, payment_verified,
    idempotency_key, correlation_id
  ) values (
    v_tenant, trim(p_service_id), nullif(trim(p_staff_id), ''), nullif(trim(p_resource_id), ''),
    trim(p_customer_ref), 'hold',
    p_start, p_end, greatest(coalesce(p_buffer_before, 0), 0), greatest(coalesce(p_buffer_after, 0), 0),
    coalesce(nullif(trim(p_timezone), ''), 'UTC'),
    p_hold_expires_at, coalesce(p_payment_required, false), false,
    trim(p_idempotency_key), trim(p_correlation_id)
  )
  returning * into v_row;

  return jsonb_build_object('ok', true, 'replay', false, 'reservation', to_jsonb(v_row));
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'idempotency_conflict');
end;
$$;

revoke all on function public.booking_v2_hold_reservation(
  text, text, text, text, timestamptz, timestamptz, integer, integer, text, timestamptz, text, text, boolean
) from public, anon;
grant execute on function public.booking_v2_hold_reservation(
  text, text, text, text, timestamptz, timestamptz, integer, integer, text, timestamptz, text, text, boolean
) to authenticated;

create or replace function public.booking_v2_confirm_reservation(
  p_reservation_id uuid,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_row public.booking_v2_reservations%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;

  select * into v_row
  from public.booking_v2_reservations
  where id = p_reservation_id and tenant_id = v_tenant
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if v_row.status = 'confirmed' and v_row.idempotency_key = p_idempotency_key then
    return jsonb_build_object('ok', true, 'replay', true, 'reservation', to_jsonb(v_row));
  end if;

  if v_row.status not in ('hold', 'pending_payment') then
    return jsonb_build_object('ok', false, 'code', 'invalid_state', 'status', v_row.status);
  end if;

  if v_row.hold_expires_at is not null and v_row.hold_expires_at <= now() then
    update public.booking_v2_reservations
      set status = 'expired', updated_at = now()
      where id = v_row.id;
    return jsonb_build_object('ok', false, 'code', 'hold_expired');
  end if;

  update public.booking_v2_reservations
    set status = 'confirmed', updated_at = now()
    where id = v_row.id
    returning * into v_row;

  return jsonb_build_object('ok', true, 'replay', false, 'reservation', to_jsonb(v_row));
end;
$$;

revoke all on function public.booking_v2_confirm_reservation(uuid, text) from public, anon;
grant execute on function public.booking_v2_confirm_reservation(uuid, text) to authenticated;

create or replace function public.booking_v2_cancel_reservation(
  p_reservation_id uuid,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_row public.booking_v2_reservations%rowtype;
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;

  select * into v_row
  from public.booking_v2_reservations
  where id = p_reservation_id and tenant_id = v_tenant
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if v_row.status = 'cancelled' then
    return jsonb_build_object('ok', true, 'replay', true, 'reservation', to_jsonb(v_row));
  end if;

  if v_row.status in ('expired', 'rescheduled') then
    return jsonb_build_object('ok', false, 'code', 'invalid_state', 'status', v_row.status);
  end if;

  update public.booking_v2_reservations
    set status = 'cancelled', updated_at = now()
    where id = v_row.id
    returning * into v_row;

  return jsonb_build_object('ok', true, 'replay', false, 'reservation', to_jsonb(v_row));
end;
$$;

revoke all on function public.booking_v2_cancel_reservation(uuid, text) from public, anon;
grant execute on function public.booking_v2_cancel_reservation(uuid, text) to authenticated;

create or replace function public.booking_v2_list_reservations(
  p_limit integer default 50
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public._presence_tenant_for_auth();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if v_tenant is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized_tenant');
  end if;

  return jsonb_build_object(
    'ok', true,
    'evidence_source', 'durable_sql',
    'rows', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.start_at desc)
      from (
        select *
        from public.booking_v2_reservations
        where tenant_id = v_tenant
        order by start_at desc
        limit v_limit
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.booking_v2_list_reservations(integer) from public, anon;
grant execute on function public.booking_v2_list_reservations(integer) to authenticated;

comment on function public.booking_v2_hold_reservation is
  'Agent 5 V7 durable hold writer — apply only after owner YES; no checkout open.';

commit;
