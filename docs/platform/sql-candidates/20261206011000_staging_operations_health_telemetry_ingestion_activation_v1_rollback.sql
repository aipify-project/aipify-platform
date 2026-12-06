-- Nondestructive Staging activation rollback — sets ingestion_enabled=false.
-- Does not drop tables, samples, observations, or deploy history.

update public.platform_health_telemetry_settings
set ingestion_enabled = false,
    updated_at = now(),
    notes = 'activation rollback — ingestion_enabled=false; history retained'
where id = 1;

select id, ingestion_enabled, updated_at, notes
from public.platform_health_telemetry_settings
where id = 1;
