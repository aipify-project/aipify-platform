-- NOT APPROVED — decision pack only. Do not apply.
-- Proposed private bucket: tcm-message-attachments
-- Limits: 10 MiB, MIME+magic, quarantine until CLEAN, 60s signed GET, 90d retention
-- Separate ClamAV worker. Never reuse other buckets.
-- Tenant scoped by program_id + organization_id. Audit all access.
SELECT 1;
