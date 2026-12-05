-- PLATFORM FINANCE — MRR/ARR daily immutable snapshot history V1
-- Date: 2026-12-05
-- Feature owner: PLATFORM ADMIN
-- SQL_APPLY=NO until exact owner YES:
--   YES_STAGING_PLATFORM_FINANCE_MRR_ARR_SNAPSHOT_HISTORY_V1_20261205
-- Target when authorized: Staging auedugihkduoaikfusqe FIRST
-- Production qbcqoixhrvhnuwphefvw requires a SEPARATE YES after Staging E2E.
--
-- Prerequisite (already LIVE from prior YES — do not invent history):
--   finance_metrics_v1_20261205
--   _platform_finance_eligible_recurring_subscriptions()
--   _platform_finance_normalize_monthly_amount(numeric, text)
--   get_platform_finance_mrr_by_currency()
--   get_platform_finance_metric_series(...)
--
-- Intent:
--   1) Store daily immutable MRR/ARR snapshots (currency-separated)
--   2) Capture only the UTC calendar day being written — no historical backfill invention
--   3) Idempotent capture (first write wins for a snapshot_date)
--   4) Wire metric_series('mrr'|'arr') to snapshots only
--   5) Gaps without snapshots stay omitted / unavailable — never reconstructed
--
-- Excludes (via eligible helper): Lifetime, free, platform-own, SPA one-time, invoice placeholders
-- Annual → monthly / 12; cancellations/upgrades reflected only in subsequent day captures
-- STRIPE_WRITES=NO · DELETE=NO · AUTOMATIC_ROLLBACK=NO · FABRICATED_METRICS=NO

begin;

-- Preconditions
do $$
begin
  if to_regprocedure('public.is_platform_admin()') is null then
    raise exception 'prerequisite_missing_is_platform_admin';
  end if;
  if to_regprocedure('public._platform_finance_metrics_definition_version()') is null then
    raise exception 'prerequisite_missing_metrics_definition_version';
  end if;
  if to_regprocedure('public._platform_finance_eligible_recurring_subscriptions()') is null then
    raise exception 'prerequisite_missing_eligible_recurring_subscriptions';
  end if;
  if to_regprocedure('public.get_platform_finance_mrr_by_currency()') is null then
    raise exception 'prerequisite_missing_get_platform_finance_mrr_by_currency';
  end if;
  if to_regprocedure('public.get_platform_finance_metric_series(text, date, date, text)') is null then
    raise exception 'prerequisite_missing_get_platform_finance_metric_series';
  end if;
end;
$$;

create table if not exists public.platform_finance_mrr_arr_daily_snapshots (
  snapshot_date date not null,
  definition_version text not null
    check (definition_version = 'finance_metrics_v1_20261205'),
  captured_at timestamptz not null,
  eligible_subscription_count integer not null
    check (eligible_subscription_count >= 0),
  mrr_by_currency jsonb not null default '{}'::jsonb,
  arr_by_currency jsonb not null default '{}'::jsonb,
  capture_source text not null default 'eligible_recurring_subscriptions',
  captured_by text not null default 'platform_finance_mrr_arr_snapshot_v1',
  primary key (snapshot_date, definition_version)
);

comment on table public.platform_finance_mrr_arr_daily_snapshots is
  'Immutable daily MRR/ARR snapshots by currency. Gaps without rows are unavailable — never invent history.';

create index if not exists platform_finance_mrr_arr_daily_snapshots_captured_at_idx
  on public.platform_finance_mrr_arr_daily_snapshots (captured_at desc);

alter table public.platform_finance_mrr_arr_daily_snapshots enable row level security;

revoke all on table public.platform_finance_mrr_arr_daily_snapshots from public, anon;
grant select on table public.platform_finance_mrr_arr_daily_snapshots to authenticated, service_role;
-- Writes only via security definer capture RPC (service_role / authenticated admin).

create table if not exists public.platform_finance_mrr_arr_snapshot_audit (
  id bigserial primary key,
  snapshot_date date not null,
  definition_version text not null,
  action text not null check (action in ('captured', 'idempotent_hit')),
  captured_at timestamptz not null default now(),
  actor_auth_user_id uuid null,
  detail jsonb not null default '{}'::jsonb
);

alter table public.platform_finance_mrr_arr_snapshot_audit enable row level security;
revoke all on table public.platform_finance_mrr_arr_snapshot_audit from public, anon;
grant select on table public.platform_finance_mrr_arr_snapshot_audit to authenticated, service_role;

-- Internal eligibility without permission gate (used by capture under service_role).
create or replace function public._platform_finance_eligible_recurring_subscriptions_core()
returns table (
  subscription_id uuid,
  customer_id uuid,
  organization_id uuid,
  currency text,
  monthly_amount numeric,
  billing_cycle text,
  plan_type text,
  price_amount numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.id,
    s.customer_id,
    o.id as organization_id,
    upper(nullif(btrim(s.currency), '')) as currency,
    public._platform_finance_normalize_monthly_amount(s.price_amount, s.billing_cycle) as monthly_amount,
    lower(nullif(btrim(s.billing_cycle), '')) as billing_cycle,
    lower(nullif(btrim(s.plan_type), '')) as plan_type,
    s.price_amount
  from public.subscriptions s
  join public.customers cu on cu.id = s.customer_id
  join public.organizations o on o.id = cu.id
  join public.companies co on co.id = cu.company_id
  where coalesce(co.is_platform, false) = false
    and s.status = 'active'
    and coalesce(s.license_service_status, 'active') in ('active', 'grace_period')
    and lower(coalesce(s.billing_cycle, '')) in ('monthly', 'yearly', 'annual', 'annually')
    and lower(coalesce(s.plan_type, '')) in ('starter', 'growth', 'business', 'enterprise')
    and lower(coalesce(s.plan_type, '')) <> 'lifetime'
    and lower(coalesce(s.billing_cycle, '')) <> 'lifetime'
    and lower(coalesce(s.plan_key, '')) <> 'lifetime'
    and coalesce(s.price_amount, 0) > 0
    and nullif(btrim(s.currency), '') is not null
    and public._platform_finance_normalize_monthly_amount(s.price_amount, s.billing_cycle) is not null
    and (
      to_regclass('public.sales_partner_paid_license_activations') is null
      or not exists (
        select 1
        from public.sales_partner_paid_license_activations spa
        where spa.owner_tenant_id = o.id
          and spa.created_at >= s.created_at - interval '2 days'
          and spa.created_at <= s.created_at + interval '2 days'
      )
    );
$$;

revoke all on function public._platform_finance_eligible_recurring_subscriptions_core() from public, anon;
grant execute on function public._platform_finance_eligible_recurring_subscriptions_core() to service_role;

-- Keep public eligible wrapper: admin gate + core (cancellations/upgrades/annual via same rules).
create or replace function public._platform_finance_eligible_recurring_subscriptions()
returns table (
  subscription_id uuid,
  customer_id uuid,
  organization_id uuid,
  currency text,
  monthly_amount numeric,
  billing_cycle text,
  plan_type text,
  price_amount numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Insufficient permissions';
  end if;
  return query
  select * from public._platform_finance_eligible_recurring_subscriptions_core();
end;
$$;

revoke all on function public._platform_finance_eligible_recurring_subscriptions() from public, anon, authenticated;
grant execute on function public._platform_finance_eligible_recurring_subscriptions() to authenticated, service_role;

create or replace function public.capture_platform_finance_mrr_arr_daily_snapshot(
  p_snapshot_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_def text := public._platform_finance_metrics_definition_version();
  v_day date := coalesce(p_snapshot_date, (timezone('utc', now()))::date);
  v_today date := (timezone('utc', now()))::date;
  v_existing public.platform_finance_mrr_arr_daily_snapshots%rowtype;
  v_mrr jsonb := '{}'::jsonb;
  v_arr jsonb := '{}'::jsonb;
  v_count int := 0;
  v_now timestamptz := timezone('utc', now());
  v_actor uuid := auth.uid();
  v_is_service boolean := coalesce(auth.jwt() ->> 'role', auth.role()) = 'service_role';
  r record;
begin
  if not (public.is_platform_admin() or v_is_service) then
    raise exception 'Insufficient permissions';
  end if;

  -- No invented historical backfill from current subscription state.
  if v_day <> v_today then
    return jsonb_build_object(
      'ok', false,
      'reason', 'historical_backfill_forbidden',
      'snapshot_date', v_day,
      'utc_today', v_today,
      'note',
        'Snapshots may only capture the current UTC calendar day. Gaps remain unavailable.'
    );
  end if;

  select * into v_existing
  from public.platform_finance_mrr_arr_daily_snapshots s
  where s.snapshot_date = v_day
    and s.definition_version = v_def;

  if found then
    insert into public.platform_finance_mrr_arr_snapshot_audit (
      snapshot_date, definition_version, action, captured_at, actor_auth_user_id, detail
    ) values (
      v_day, v_def, 'idempotent_hit', v_now, v_actor,
      jsonb_build_object('eligible_subscription_count', v_existing.eligible_subscription_count)
    );
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'snapshot_date', v_existing.snapshot_date,
      'definition_version', v_existing.definition_version,
      'captured_at', v_existing.captured_at,
      'eligible_subscription_count', v_existing.eligible_subscription_count,
      'mrr_by_currency', v_existing.mrr_by_currency,
      'arr_by_currency', v_existing.arr_by_currency
    );
  end if;

  for r in
    select e.currency, sum(e.monthly_amount)::numeric(14, 2) as mrr_amount
    from public._platform_finance_eligible_recurring_subscriptions_core() e
    where e.currency is not null
      and e.monthly_amount is not null
    group by e.currency
    order by e.currency
  loop
    v_mrr := v_mrr || jsonb_build_object(r.currency, r.mrr_amount);
    v_arr := v_arr || jsonb_build_object(r.currency, round(r.mrr_amount * 12, 2));
  end loop;

  select count(*)::int into v_count
  from public._platform_finance_eligible_recurring_subscriptions_core();

  insert into public.platform_finance_mrr_arr_daily_snapshots (
    snapshot_date,
    definition_version,
    captured_at,
    eligible_subscription_count,
    mrr_by_currency,
    arr_by_currency,
    capture_source,
    captured_by
  ) values (
    v_day,
    v_def,
    v_now,
    v_count,
    v_mrr,
    v_arr,
    'eligible_recurring_subscriptions',
    'platform_finance_mrr_arr_snapshot_v1'
  )
  on conflict (snapshot_date, definition_version) do nothing;

  select * into v_existing
  from public.platform_finance_mrr_arr_daily_snapshots s
  where s.snapshot_date = v_day
    and s.definition_version = v_def;

  insert into public.platform_finance_mrr_arr_snapshot_audit (
    snapshot_date, definition_version, action, captured_at, actor_auth_user_id, detail
  ) values (
    v_day, v_def, 'captured', v_now, v_actor,
    jsonb_build_object(
      'eligible_subscription_count', v_existing.eligible_subscription_count,
      'mrr_by_currency', v_existing.mrr_by_currency
    )
  );

  -- Best-effort trust audit when available (never invent dependency).
  if to_regprocedure('public.record_trust_audit_event(uuid, text, text, text, text, text, uuid, jsonb)') is not null then
    begin
      perform public.record_trust_audit_event(
        null,
        'platform_finance',
        'mrr_arr_daily_snapshot_captured',
        'platform_finance_mrr_arr_snapshot_v1',
        'snapshot',
        v_day::text,
        v_actor,
        jsonb_build_object(
          'definition_version', v_def,
          'eligible_subscription_count', v_existing.eligible_subscription_count,
          'captured_at', v_existing.captured_at
        )
      );
    exception when others then
      null;
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'snapshot_date', v_existing.snapshot_date,
    'definition_version', v_existing.definition_version,
    'captured_at', v_existing.captured_at,
    'eligible_subscription_count', v_existing.eligible_subscription_count,
    'mrr_by_currency', v_existing.mrr_by_currency,
    'arr_by_currency', v_existing.arr_by_currency,
    'verified_zero',
      (v_existing.eligible_subscription_count = 0 and v_existing.mrr_by_currency = '{}'::jsonb)
  );
end;
$$;

revoke all on function public.capture_platform_finance_mrr_arr_daily_snapshot(date) from public, anon;
grant execute on function public.capture_platform_finance_mrr_arr_daily_snapshot(date) to authenticated, service_role;

-- Replace metric_series so mrr/arr read immutable snapshots (cash path unchanged).
create or replace function public.get_platform_finance_metric_series(
  p_metric text,
  p_from date,
  p_to date,
  p_grain text default 'month'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_def text := public._platform_finance_metrics_definition_version();
  v_metric text := lower(nullif(btrim(coalesce(p_metric, '')), ''));
  v_grain text := lower(nullif(btrim(coalesce(p_grain, 'month')), ''));
  v_from date := p_from;
  v_to date := p_to;
  v_rows jsonb := '[]'::jsonb;
  v_snap_count int := 0;
begin
  if not public.is_platform_admin() then
    raise exception 'Insufficient permissions';
  end if;

  if v_metric is null or v_metric not in ('gross_collected_cash', 'mrr', 'arr') then
    return jsonb_build_object(
      'definition_version', v_def,
      'metric', p_metric,
      'grain', p_grain,
      'state', 'unavailable',
      'reason', 'unsupported_metric',
      'rows', '[]'::jsonb
    );
  end if;

  if v_grain is null or v_grain not in ('month', 'day') then
    return jsonb_build_object(
      'definition_version', v_def,
      'metric', v_metric,
      'grain', p_grain,
      'state', 'unavailable',
      'reason', 'unsupported_grain',
      'rows', '[]'::jsonb
    );
  end if;

  if v_from is null or v_to is null or v_to < v_from then
    return jsonb_build_object(
      'definition_version', v_def,
      'metric', v_metric,
      'grain', v_grain,
      'state', 'unavailable',
      'reason', 'invalid_date_range',
      'rows', '[]'::jsonb
    );
  end if;

  if v_metric in ('mrr', 'arr') then
    select count(*)::int into v_snap_count
    from public.platform_finance_mrr_arr_daily_snapshots s
    where s.definition_version = v_def
      and s.snapshot_date >= v_from
      and s.snapshot_date <= v_to;

    if v_snap_count = 0 then
      return jsonb_build_object(
        'definition_version', v_def,
        'metric', v_metric,
        'grain', v_grain,
        'from', v_from,
        'to', v_to,
        'state', 'unavailable',
        'reason', 'historical_mrr_snapshots_missing_in_range',
        'rows', '[]'::jsonb,
        'note',
          'No immutable MRR/ARR snapshots exist in this range. Current MRR is available from get_platform_finance_mrr_by_currency() only. Gaps are not invented.'
      );
    end if;

    with snaps as (
      select
        s.snapshot_date,
        s.captured_at,
        s.eligible_subscription_count,
        case when v_metric = 'mrr' then s.mrr_by_currency else s.arr_by_currency end as by_currency
      from public.platform_finance_mrr_arr_daily_snapshots s
      where s.definition_version = v_def
        and s.snapshot_date >= v_from
        and s.snapshot_date <= v_to
    ),
    expanded as (
      select
        sn.snapshot_date,
        sn.captured_at,
        upper(k.key) as currency,
        (k.value)::numeric as value
      from snaps sn
      cross join lateral jsonb_each_text(sn.by_currency) as k(key, value)
      where sn.by_currency <> '{}'::jsonb
        and (k.value) ~ '^-?[0-9]+(\.[0-9]+)?$'
    ),
    bucketed as (
      select
        e.currency,
        case
          when v_grain = 'day' then e.snapshot_date
          else date_trunc('month', e.snapshot_date::timestamp)::date
        end as bucket_start,
        -- Stock metric: use latest snapshot within the bucket (not sum).
        (array_agg(e.value order by e.snapshot_date desc, e.captured_at desc))[1]::numeric(14, 2) as value
      from expanded e
      group by 1, 2
    ),
    -- Verified-zero snapshot days/months with empty currency maps still prove capture happened.
    zero_buckets as (
      select
        case
          when v_grain = 'day' then sn.snapshot_date
          else date_trunc('month', sn.snapshot_date::timestamp)::date
        end as bucket_start
      from snaps sn
      where sn.by_currency = '{}'::jsonb
         or sn.eligible_subscription_count = 0
      group by 1
    )
    select coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'currency', b.currency,
            'bucket_start', b.bucket_start,
            'value', b.value,
            'source', 'platform_finance_mrr_arr_daily_snapshots',
            'definition_version', v_def
          )
          order by b.currency, b.bucket_start
        )
        from bucketed b
      ),
      '[]'::jsonb
    )
    into v_rows;

    return jsonb_build_object(
      'definition_version', v_def,
      'metric', v_metric,
      'grain', v_grain,
      'from', v_from,
      'to', v_to,
      'state', 'value',
      'reason', null,
      'rows', v_rows,
      'snapshot_days_in_range', v_snap_count,
      'verified_zero',
        (v_rows = '[]'::jsonb and exists (select 1 from zero_buckets)),
      'note',
        'Rows come only from immutable daily snapshots. Days/months without a snapshot are omitted (unavailable gap). Currency maps stay separate. ARR = 12 × MRR at capture.',
      'fx_note',
        'Rows are per currency. Never sum across currencies without an approved FX contract.'
    );
  end if;

  -- gross_collected_cash (unchanged economic-dedupe path; Unix-safe paid_at).
  with raw as (
    select
      pe.id,
      pe.provider_event_id,
      pe.created_at,
      pe.status,
      pe.event_type,
      pe.raw_payload,
      nullif(upper(btrim(coalesce(pe.raw_payload->>'currency', ''))), '') as currency,
      case
        when (pe.raw_payload->>'amount_total') ~ '^[0-9]+(\.[0-9]+)?$'
          then round((pe.raw_payload->>'amount_total')::numeric / 100.0, 2)
        else null
      end as amount_major,
      coalesce(
        nullif(btrim(pe.raw_payload->>'invoice'), ''),
        nullif(btrim(pe.raw_payload->>'invoice_id'), ''),
        nullif(btrim(pe.raw_payload->'metadata'->>'invoice'), ''),
        nullif(btrim(pe.raw_payload->>'id'), ''),
        nullif(btrim(pe.provider_event_id), ''),
        pe.id::text
      ) as economic_key,
      case
        when pe.provider_event_id like 'evt_%' then 1
        else 9
      end as economic_rank,
      coalesce(
        case
          when nullif(btrim(pe.raw_payload->>'paid_at'), '') ~ '^[0-9]{10}(\.[0-9]+)?$'
            then to_timestamp((pe.raw_payload->>'paid_at')::double precision)
          when nullif(btrim(pe.raw_payload->>'paid_at'), '') is not null
            then (pe.raw_payload->>'paid_at')::timestamptz
          else null
        end,
        case
          when nullif(btrim(pe.raw_payload->>'created'), '') ~ '^[0-9]{10}(\.[0-9]+)?$'
            then to_timestamp((pe.raw_payload->>'created')::double precision)
          when nullif(btrim(pe.raw_payload->>'created'), '') is not null
            then (pe.raw_payload->>'created')::timestamptz
          else null
        end,
        pe.created_at
      ) as paid_at
    from public.payment_events pe
    where pe.provider = 'stripe'
      and pe.provider_event_id like 'evt_%'
      and coalesce(pe.status, '') <> 'superseded_by_canonical_evt'
      and (
        pe.event_type = 'payment_succeeded'
        or pe.event_type ilike '%payment_succeeded%'
        or pe.event_type ilike '%checkout.session.completed%'
      )
      and pe.created_at::date >= v_from
      and pe.created_at::date <= v_to
  ),
  ranked as (
    select distinct on (r.economic_key)
      r.currency,
      r.amount_major,
      r.paid_at,
      r.economic_key
    from raw r
    where r.currency is not null
      and r.amount_major is not null
      and r.amount_major > 0
    order by r.economic_key, r.economic_rank asc, r.paid_at desc nulls last
  ),
  bucketed as (
    select
      currency,
      case
        when v_grain = 'day' then date_trunc('day', paid_at)::date
        else date_trunc('month', paid_at)::date
      end as bucket_start,
      sum(amount_major)::numeric(14, 2) as value
    from ranked
    group by 1, 2
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'currency', b.currency,
        'bucket_start', b.bucket_start,
        'value', b.value,
        'source', 'payment_events',
        'definition_version', v_def
      )
      order by b.currency, b.bucket_start
    ),
    '[]'::jsonb
  )
  into v_rows
  from bucketed b;

  return jsonb_build_object(
    'definition_version', v_def,
    'metric', 'gross_collected_cash',
    'grain', v_grain,
    'from', v_from,
    'to', v_to,
    'state', 'value',
    'reason', null,
    'rows', v_rows,
    'cash_vs_accounting_note',
      'Series is confirmed gross cash collections. It is not accounting revenue and not MRR.',
    'fx_note',
      'Rows are per currency. Never sum across currencies without an approved FX contract.'
  );
end;
$$;

revoke all on function public.get_platform_finance_metric_series(text, date, date, text) from public, anon;
grant execute on function public.get_platform_finance_metric_series(text, date, date, text) to authenticated, service_role;

commit;
