-- CANDIDATE ONLY — DO NOT APPLY without exact owner YES.
-- AIPIFY Agent 5 Operational Foundation V2
-- Additive overlap / capacity / idempotency safety for booking reservations.
-- Feature owner: CUSTOMER APP
-- Status: PREPARED_ONLY | BOOKING_DURABLE_SAFETY_VERIFIED remains false until apply+verify

-- Rollback: drop functions/constraints/indexes introduced below (nondestructive to apt610 data).
-- Verify: concurrent hold RPCs return overlap; unique (tenant_id, idempotency_key); RLS enabled.

begin;

create table if not exists public.booking_v2_reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  service_id text not null,
  staff_id text null,
  resource_id text null,
  customer_ref text not null,
  status text not null check (status in (
    'hold', 'pending_payment', 'confirmed', 'cancelled', 'expired', 'rescheduled'
  )),
  start_at timestamptz not null,
  end_at timestamptz not null,
  buffer_before_minutes integer not null default 0 check (buffer_before_minutes >= 0),
  buffer_after_minutes integer not null default 0 check (buffer_after_minutes >= 0),
  timezone text not null,
  hold_expires_at timestamptz null,
  payment_required boolean not null default false,
  payment_verified boolean not null default false,
  provider_payment_ref text null,
  idempotency_key text not null,
  correlation_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_v2_reservations_range_chk check (start_at < end_at),
  constraint booking_v2_reservations_idempotency_uq unique (tenant_id, idempotency_key)
);

create index if not exists booking_v2_reservations_tenant_staff_time_idx
  on public.booking_v2_reservations (tenant_id, staff_id, start_at, end_at)
  where status in ('hold', 'pending_payment', 'confirmed');

create index if not exists booking_v2_reservations_tenant_resource_time_idx
  on public.booking_v2_reservations (tenant_id, resource_id, start_at, end_at)
  where status in ('hold', 'pending_payment', 'confirmed');

alter table public.booking_v2_reservations enable row level security;
revoke all on public.booking_v2_reservations from public, anon, authenticated;

-- Exclusion-style overlap helper (staff). Uses buffered ranges.
create or replace function public.booking_v2_staff_overlap_exists(
  p_tenant_id uuid,
  p_staff_id text,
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
      and r.staff_id is not distinct from p_staff_id
      and r.status in ('hold', 'pending_payment', 'confirmed')
      and (p_exclude_id is null or r.id <> p_exclude_id)
      and (r.start_at - make_interval(mins => r.buffer_before_minutes))
          < (p_end + make_interval(mins => greatest(p_buffer_after, 0)))
      and (p_start - make_interval(mins => greatest(p_buffer_before, 0)))
          < (r.end_at + make_interval(mins => r.buffer_after_minutes))
  );
$$;

revoke all on function public.booking_v2_staff_overlap_exists(uuid, text, timestamptz, timestamptz, integer, integer, uuid)
  from public, anon, authenticated;

comment on table public.booking_v2_reservations is
  'Agent 5 V2 durable reservation boundary — apply only after owner YES; no LIVE activation in migration.';

commit;
