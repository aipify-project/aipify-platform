-- HOTFIX (Production data compatibility) — Platform Finance metric series
-- Date: 2026-12-05
-- Parent apply: YES_PRODUCTION_PLATFORM_FINANCE_MRR_ARR_METRIC_SERIES_V1_20261205
-- Immutable parent SQL: fd1db14c / SHA256 70848e70… (already applied once)
--
-- Root cause: Stripe raw_payload.created is a Unix epoch integer string.
-- Parent cast `->>'created'::timestamptz` raises 22008 on Production rows.
-- Fix: accept ISO timestamps OR Unix epoch; else fall back to pe.created_at.
-- Additive CREATE OR REPLACE of one function only. No row mutations.
-- STRIPE_WRITES=NO · FINANCIAL_MUTATIONS=NO · AUTOMATIC_ROLLBACK=NO

begin;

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
      case
        when nullif(btrim(pe.raw_payload->>'paid_at'), '') ~ '^[0-9]{4}-'
          then (pe.raw_payload->>'paid_at')::timestamptz
        when nullif(btrim(pe.raw_payload->>'created'), '') ~ '^[0-9]{4}-'
          then (pe.raw_payload->>'created')::timestamptz
        when nullif(btrim(pe.raw_payload->>'created'), '') ~ '^[0-9]+(\.[0-9]+)?$'
          then to_timestamp((pe.raw_payload->>'created')::double precision)
        else pe.created_at
      end as paid_at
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
        when v_grain = 'month' then date_trunc('month', paid_at)::date
        else date_trunc('day', paid_at)::date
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
