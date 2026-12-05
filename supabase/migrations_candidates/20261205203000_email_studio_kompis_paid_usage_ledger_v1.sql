-- CANDIDATE ONLY — DO NOT APPLY without owner YES.
-- Email Studio Kompis paid assist durable tenant daily usage ledger (Staging→Production later).
-- Process-local counters already enforce daily_limit=50 in-process; this adds multi-instance durability.
-- No Production apply. No mass send. No customer content storage.

-- BEGIN CANDIDATE

create table if not exists public.email_studio_kompis_paid_usage_daily (
  organization_id uuid not null,
  usage_day date not null,
  request_count integer not null default 0 check (request_count >= 0),
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  estimated_usd numeric(12, 6) not null default 0 check (estimated_usd >= 0),
  updated_at timestamptz not null default now(),
  primary key (organization_id, usage_day)
);

comment on table public.email_studio_kompis_paid_usage_daily is
  'Email Studio paid assist daily counters per tenant — metadata only; no draft content.';

alter table public.email_studio_kompis_paid_usage_daily enable row level security;
revoke all on table public.email_studio_kompis_paid_usage_daily from public, anon, authenticated;

create or replace function public.reserve_email_studio_kompis_paid_usage(
  p_organization_id uuid,
  p_daily_limit integer default 50
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (timezone('utc', now()))::date;
  v_count integer;
begin
  if p_organization_id is null then
    return jsonb_build_object('ok', false, 'reason', 'organization_required');
  end if;
  if p_daily_limit is null or p_daily_limit < 1 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_limit');
  end if;

  insert into public.email_studio_kompis_paid_usage_daily as u (
    organization_id, usage_day, request_count
  ) values (
    p_organization_id, v_day, 0
  )
  on conflict (organization_id, usage_day) do nothing;

  select request_count into v_count
  from public.email_studio_kompis_paid_usage_daily
  where organization_id = p_organization_id and usage_day = v_day
  for update;

  if v_count >= p_daily_limit then
    return jsonb_build_object(
      'ok', false,
      'reason', 'daily_limit',
      'used', v_count,
      'limit', p_daily_limit,
      'usage_day', v_day
    );
  end if;

  update public.email_studio_kompis_paid_usage_daily
  set request_count = request_count + 1,
      updated_at = now()
  where organization_id = p_organization_id and usage_day = v_day
  returning request_count into v_count;

  return jsonb_build_object(
    'ok', true,
    'used', v_count,
    'remaining', greatest(p_daily_limit - v_count, 0),
    'limit', p_daily_limit,
    'usage_day', v_day
  );
end;
$$;

revoke all on function public.reserve_email_studio_kompis_paid_usage(uuid, integer) from public, anon, authenticated;

create or replace function public.commit_email_studio_kompis_paid_usage_tokens(
  p_organization_id uuid,
  p_input_tokens integer,
  p_output_tokens integer,
  p_estimated_usd numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (timezone('utc', now()))::date;
begin
  if p_organization_id is null then
    return jsonb_build_object('ok', false, 'reason', 'organization_required');
  end if;

  update public.email_studio_kompis_paid_usage_daily
  set input_tokens = input_tokens + greatest(coalesce(p_input_tokens, 0), 0),
      output_tokens = output_tokens + greatest(coalesce(p_output_tokens, 0), 0),
      estimated_usd = estimated_usd + greatest(coalesce(p_estimated_usd, 0), 0),
      updated_at = now()
  where organization_id = p_organization_id and usage_day = v_day;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'usage_row_missing');
  end if;

  return jsonb_build_object('ok', true, 'usage_day', v_day);
end;
$$;

revoke all on function public.commit_email_studio_kompis_paid_usage_tokens(uuid, integer, integer, numeric)
  from public, anon, authenticated;

-- END CANDIDATE
