-- Production ACTIVATION candidate ONLY — do not apply without exact owner YES
-- YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1
-- Target: qbcqoixhrvhnuwphefvw
-- Prerequisite: YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1 applied
-- Purpose: flip ingestion_enabled=true on Production ONLY.
-- Does NOT register webhooks, secrets, schedules, or synthetic samples.

update public.platform_health_telemetry_settings
set ingestion_enabled = true,
    updated_at = now(),
    notes = 'ingestion_enabled=true via YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_ACTIVATION_V1 — external webhook/schedule still separate if required'
where id = 1;

select id, ingestion_enabled, updated_at, notes
from public.platform_health_telemetry_settings
where id = 1;
