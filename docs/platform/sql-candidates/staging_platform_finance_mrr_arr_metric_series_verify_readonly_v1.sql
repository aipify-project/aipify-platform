-- READONLY VERIFY — Staging auedugihkduoaikfusqe (and reusable on Production after apply)
-- No writes. SQL_APPLY of this file is a read-only check only.
-- Reports function presence, sample RPC shapes, and preserve-guard counts.

select
  to_regprocedure('public.get_platform_finance_mrr_by_currency()') is not null as mrr_rpc_present,
  to_regprocedure('public.get_platform_finance_metric_series(text,date,date,text)') is not null as series_rpc_present,
  public._platform_finance_metrics_definition_version() as definition_version;

-- Sample current MRR (may be empty verified zero)
select public.get_platform_finance_mrr_by_currency() as mrr_payload;

-- Sample cash series last 12 months
select public.get_platform_finance_metric_series(
  'gross_collected_cash',
  (current_date - interval '12 months')::date,
  current_date,
  'month'
) as cash_series_payload;

-- Sample MRR series (must be unavailable without snapshots)
select public.get_platform_finance_metric_series(
  'mrr',
  (current_date - interval '12 months')::date,
  current_date,
  'month'
) as mrr_series_payload;

-- Preserve inventory (informational — Production expected ≥1; Staging may be 0)
select
  (select count(*) from public.payment_events
    where provider = 'stripe'
      and provider_event_id like 'evt_1UhA4zJY%'
      and event_type = 'payment_succeeded') as pe_499_count,
  case
    when to_regclass('public.sales_partner_paid_license_activations') is null then null
    else (
      select count(*) from public.sales_partner_paid_license_activations
      where payment_ref like 'evt_1UhA4zJY%' and license_level_key = 'starter'
    )
  end as spa_499_count,
  (select count(*) from public.invoices
    where invoice_number = 'AIP-INV-000001'
      and amount = 299.00
      and upper(currency) = 'EUR'
      and status = 'paid') as inv_eur299_count;
