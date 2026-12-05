-- ROLLBACK — Staging auedugihkduoaikfusqe
-- Companion to 20261205080000_staging_platform_finance_mrr_arr_metric_series_v1.sql
-- Nondestructive: DROP FUNCTION only. No row deletes. No Stripe. No Sales Register changes.
-- Token (same apply YES must name rollback if revert requested):
--   YES_STAGING_PLATFORM_FINANCE_MRR_ARR_METRIC_SERIES_V1_20261205

begin;

drop function if exists public.get_platform_finance_metric_series(text, date, date, text);
drop function if exists public.get_platform_finance_mrr_by_currency();
drop function if exists public._platform_finance_eligible_recurring_subscriptions();
drop function if exists public._platform_finance_normalize_monthly_amount(numeric, text);
drop function if exists public._platform_finance_metrics_definition_version();

commit;
