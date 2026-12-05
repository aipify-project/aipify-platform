-- CANDIDATE ONLY — Staging auedugihkduoaikfusqe FIRST
-- DO NOT APPLY without exact owner token:
--   YES_STAGING_PLATFORM_FINANCE_MRR_ARR_METRIC_SERIES_V1_20261205
-- Production qbcqoixhrvhnuwphefvw requires a SEPARATE YES after Staging E2E.
--
-- SQL_APPLY=NO until owner YES · STRIPE=NO · FINANCIAL_MUTATIONS=NO · FIXTURES=NO
-- Additive read-only RPCs only. Does NOT mutate payment_events, invoices,
-- subscriptions, sales_partner_paid_license_activations, or Sales Register rows.
--
-- Preserves:
--   LIVE Stripe ≈ 499,00 NOK payment_succeeded (evt_1UhA4zJY%)
--   SPA Starter activation for that payment_ref
--   Historical invoice AIP-INV-000001 EUR 299,00
--
-- Definitions (finance_metrics_v1_20261205) — shared with Platform Dashboard:
--   MRR(currency) = sum(normalized monthly amount) for verified recurring billable SaaS subs
--   ARR(currency) = 12 * MRR(currency)
--   gross_collected_cash = economic-deduped evt_ payment_succeeded amounts (cash, not accounting revenue)
--   Historical MRR/ARR series UNAVAILABLE until immutable snapshots exist (never reconstruct from current rows)

begin;

create or replace function public._platform_finance_metrics_definition_version()
returns text
language sql
immutable
as $$
  select 'finance_metrics_v1_20261205'::text;
$$;

revoke all on function public._platform_finance_metrics_definition_version() from public, anon, authenticated;
grant execute on function public._platform_finance_metrics_definition_version() to authenticated, service_role;

create or replace function public._platform_finance_normalize_monthly_amount(
  p_amount numeric,
  p_billing_cycle text
)
returns numeric
language plpgsql
immutable
as $$
declare
  v_cycle text := lower(nullif(btrim(coalesce(p_billing_cycle, '')), ''));
begin
  if p_amount is null or p_amount <= 0 then
    return null;
  end if;
  if v_cycle = 'monthly' then
    return round(p_amount, 2);
  end if;
  if v_cycle in ('yearly', 'annual', 'annually') then
    return round(p_amount / 12.0, 2);
  end if;
  -- Unknown / lifetime / custom cycles are not MRR-eligible
  return null;
end;
$$;

revoke all on function public._platform_finance_normalize_monthly_amount(numeric, text) from public, anon, authenticated;
grant execute on function public._platform_finance_normalize_monthly_amount(numeric, text) to authenticated, service_role;

-- Verified recurring SaaS eligibility (excludes lifetime, free, platform-own, SPA one-shot activations).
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
    -- Exclude Sales Partner paid license activations created alongside the subscription
    -- (NOK 499 SPA Starter is cash Sales, not SaaS MRR).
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
end;
$$;

revoke all on function public._platform_finance_eligible_recurring_subscriptions() from public, anon, authenticated;
grant execute on function public._platform_finance_eligible_recurring_subscriptions() to authenticated, service_role;

create or replace function public.get_platform_finance_mrr_by_currency()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_def text := public._platform_finance_metrics_definition_version();
  v_mrr jsonb := '{}'::jsonb;
  v_arr jsonb := '{}'::jsonb;
  v_count int := 0;
  r record;
begin
  if not public.is_platform_admin() then
    raise exception 'Insufficient permissions';
  end if;

  for r in
    select e.currency, sum(e.monthly_amount)::numeric(14, 2) as mrr_amount
    from public._platform_finance_eligible_recurring_subscriptions() e
    where e.currency is not null
      and e.monthly_amount is not null
    group by e.currency
    order by e.currency
  loop
    v_mrr := v_mrr || jsonb_build_object(r.currency, r.mrr_amount);
    v_arr := v_arr || jsonb_build_object(r.currency, round(r.mrr_amount * 12, 2));
  end loop;

  select count(*)::int into v_count
  from public._platform_finance_eligible_recurring_subscriptions();

  -- Verified empty set → state=value with empty maps (UI shows 0). Never invent currencies.
  return jsonb_build_object(
    'definition_version', v_def,
    'as_of', now(),
    'mrr_state', 'value',
    'mrr_reason', null,
    'mrr_by_currency', v_mrr,
    'arr_by_currency', v_arr,
    'arr_derived_from', 'mrr_by_currency_x_12',
    'eligible_subscription_count', v_count,
    'mrr_definition',
      'MRR is normalized recurring SaaS subscription value; annual divided by 12; excludes lifetime, one-time, free, internal platform-own, and Sales Partner paid license activations.',
    'cash_vs_accounting_note',
      'Gross collected cash from confirmed Stripe evt_ payments is not accounting revenue and is not MRR.',
    'fx_note',
      'Currencies are never mixed. Cross-currency totals require a separate approved FX contract.'
  );
end;
$$;

revoke all on function public.get_platform_finance_mrr_by_currency() from public, anon;
grant execute on function public.get_platform_finance_mrr_by_currency() to authenticated, service_role;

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

  -- Historical MRR/ARR must not be reconstructed from current subscription values.
  if v_metric in ('mrr', 'arr') then
    return jsonb_build_object(
      'definition_version', v_def,
      'metric', v_metric,
      'grain', v_grain,
      'from', v_from,
      'to', v_to,
      'state', 'unavailable',
      'reason', 'historical_mrr_snapshots_not_persisted',
      'rows', '[]'::jsonb,
      'note',
        'Immutable MRR/ARR bucket history is not stored yet. Current MRR is available from get_platform_finance_mrr_by_currency() only.'
    );
  end if;

  -- gross_collected_cash: confirmed evt_ payment_succeeded, economic-deduped by invoice/session/evt.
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
        nullif(pe.raw_payload->>'paid_at', '')::timestamptz,
        nullif(pe.raw_payload->>'created', '')::timestamptz,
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

  -- Verified empty source in range → state=value with rows=[] (UI shows empty chart / zeros).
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

-- Preserve guards for LIVE history live in the companion verify SQL
-- (staging/production_platform_finance_mrr_arr_metric_series_verify_readonly_v1.sql).
-- Staging may lack Production economic rows; apply must not abort on missing LIVE fixtures.

commit;
