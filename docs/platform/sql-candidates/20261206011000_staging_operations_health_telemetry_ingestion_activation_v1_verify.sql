-- Read-only Staging activation verification
select id, ingestion_enabled, uptime_window_hours, uptime_min_sample_coverage_pct, updated_at
from public.platform_health_telemetry_settings
where id = 1;

-- Expect after activation YES apply: ingestion_enabled=true
-- Expect ingest RPC still requires platform_admin
-- External Vercel webhook / probe schedule: document separately; not proven by this SQL
