-- Staging ACTIVATION candidate ONLY — do not apply without exact owner YES
-- YES_STAGING_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1
-- Prerequisite: YES_STAGING_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1 applied (schema LIVE)
-- Purpose: flip ingestion_enabled=true on Staging ONLY. Does NOT register webhooks,
-- secrets, schedules, or Production changes. No synthetic samples.

update public.platform_health_telemetry_settings
set ingestion_enabled = true,
    updated_at = now(),
    notes = 'ingestion_enabled=true via YES_STAGING_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1 — external webhook/schedule still separate if required'
where id = 1;

select id, ingestion_enabled, updated_at, notes
from public.platform_health_telemetry_settings
where id = 1;
