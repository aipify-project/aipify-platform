-- Read-only Staging verification after apply (platform admin session or service role).
-- Expect: RPC exists; platform_uptime_pct is null; services.status never default-invented operational without evidence.

select
  to_regprocedure('public.get_platform_health_operations_center()') is not null as get_rpc_exists,
  to_regprocedure('public.perform_platform_health_operations_action(jsonb)') is not null as action_rpc_exists,
  to_regclass('public.platform_health_incidents') is not null as incidents_table_exists,
  to_regclass('public.platform_health_alerts') is not null as alerts_table_exists;

-- Call as platform admin (or via API). Document expected shape:
-- select public.get_platform_health_operations_center()->'executive_summary'->>'platform_uptime_pct' as uptime_must_be_null;
-- select jsonb_agg(s->>'status') from jsonb_array_elements(public.get_platform_health_operations_center()->'services') s;
