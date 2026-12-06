-- Nondestructive Production activation rollback — sets ingestion_enabled=false.
-- Does not drop tables or delete history.

update public.platform_health_telemetry_settings
set ingestion_enabled = false,
    updated_at = now(),
    notes = 'production activation rollback — ingestion_enabled=false; history retained'
where id = 1;

select id, ingestion_enabled, updated_at, notes
from public.platform_health_telemetry_settings
where id = 1;
