-- PREPARED_ONLY
-- Read-only verification for sales_partner_future_purchase_commission_v1.
-- This file does not change schema, policy, attributions, sales, or ledger rows.

select json_build_object(
  'merchant_future_purchase_columns', (
    select coalesce(json_agg(column_name order by column_name), '[]'::json)
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'sales_partner_attribution_policy'
      and column_name like 'future_purchase%'
  ),
  'csp_future_purchase_policy_table', to_regclass('public.csp_future_purchase_commission_policy'),
  'csp_economic_activation_locked', (
    select pg_get_constraintdef(c.oid)
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'csp_future_purchase_commission_policy'
      and c.conname like '%economic_activation%'
    limit 1
  ),
  'rpcs', json_build_object(
    'get_sales_partner_future_purchase_commission_policy',
      exists(select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_sales_partner_future_purchase_commission_policy'),
    'upsert_sales_partner_future_purchase_commission_policy',
      exists(select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'upsert_sales_partner_future_purchase_commission_policy'),
    'get_csp_future_purchase_commission_policy',
      exists(select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_csp_future_purchase_commission_policy'),
    'upsert_csp_future_purchase_commission_policy',
      exists(select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'upsert_csp_future_purchase_commission_policy'),
    'csp_apply_paid_period_event',
      exists(select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'csp_apply_paid_period_event')
  ),
  'history_counts', json_build_object(
    'csp_attributed_registrations', (select count(*) from csp_attributed_registrations),
    'csp_qualified_sales', (select count(*) from csp_qualified_sales),
    'csp_commission_ledger', (select count(*) from csp_commission_ledger),
    'sales_partner_attribution_policy', (select count(*) from sales_partner_attribution_policy),
    'sales_partner_merchant_conversion_events', (select count(*) from sales_partner_merchant_conversion_events)
  )
) as future_purchase_verify;
