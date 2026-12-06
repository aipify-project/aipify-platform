-- Read-only Production verification after telemetry ingestion V1 apply.
-- No writes. No synthetic inserts. Expect ingestion_enabled=false.

select
  to_regclass('public.platform_health_telemetry_settings') is not null as settings_exists,
  to_regclass('public.platform_health_uptime_samples') is not null as uptime_samples_exists,
  to_regclass('public.platform_health_service_observations') is not null as observations_exists,
  to_regprocedure('public.get_platform_health_operations_center()') is not null as get_rpc_exists,
  to_regprocedure('public.ingest_platform_health_uptime_sample(jsonb)') is not null as ingest_uptime_exists,
  to_regprocedure('public.ingest_platform_health_service_observation(jsonb)') is not null as ingest_obs_exists,
  to_regprocedure('public.ingest_platform_health_deployment_event(jsonb)') is not null as ingest_deploy_exists;

select
  coalesce(ingestion_enabled, true) = false as ingestion_disabled,
  uptime_window_hours,
  uptime_min_sample_coverage_pct
from public.platform_health_telemetry_settings
where id = 1;

select
  (select count(*) from public.platform_health_uptime_samples) as uptime_sample_count,
  (select count(*) from public.platform_health_service_observations) as observation_count,
  (select count(*) from public.platform_health_incidents where status <> 'resolved') as open_incident_count;

-- As platform admin after apply (document expected):
-- get.executive_summary.platform_uptime_pct IS NULL when sample_count=0 (unknown/not measured)
-- get.executive_summary.open_incidents = 0 means confirmed zero registered open incidents
-- get.telemetry.ingestion_enabled = false
-- get.telemetry.uptime_availability = 'not_measured' when no samples
-- ingest_* raises ingestion_not_enabled while gate is false
-- services without observations remain unknown (not invent-green operational)
