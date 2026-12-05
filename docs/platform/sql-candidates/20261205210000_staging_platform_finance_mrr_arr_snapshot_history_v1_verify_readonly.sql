-- READ-ONLY VERIFY — Staging MRR/ARR snapshot history V1
-- SQL_APPLY=NO (read-only). Safe after Staging YES apply.

select
  to_regclass('public.platform_finance_mrr_arr_daily_snapshots') is not null as snapshots_table,
  to_regclass('public.platform_finance_mrr_arr_snapshot_audit') is not null as audit_table,
  to_regprocedure('public.capture_platform_finance_mrr_arr_daily_snapshot(date)') is not null as capture_rpc,
  to_regprocedure('public._platform_finance_eligible_recurring_subscriptions_core()') is not null as core_eligible,
  public._platform_finance_metrics_definition_version() as definition_version,
  has_function_privilege('anon', 'public.capture_platform_finance_mrr_arr_daily_snapshot(date)', 'execute') as anon_capture_exec,
  has_function_privilege('public', 'public.capture_platform_finance_mrr_arr_daily_snapshot(date)', 'execute') as public_capture_exec;

-- After admin JWT / set_config claims:
-- select public.capture_platform_finance_mrr_arr_daily_snapshot(null);
-- select public.get_platform_finance_metric_series('mrr', current_date - 30, current_date, 'day');
-- select public.get_platform_finance_metric_series('arr', current_date - 30, current_date, 'month');
-- select * from public.platform_finance_mrr_arr_daily_snapshots order by snapshot_date desc limit 5;

select count(*)::int as snapshot_row_count
from public.platform_finance_mrr_arr_daily_snapshots
where definition_version = 'finance_metrics_v1_20261205';
