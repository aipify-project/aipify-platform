-- AIPIFY_COMMERCE_INTEGRATION_CENTER_V1 — SCHEMA CANDIDATE (Phase A)
-- Feature owner: CUSTOMER APP surface + Core persistence
-- STATUS: CANDIDATE ONLY — DO NOT APPLY without exact owner YES token.
-- Nondestructive additive DDL proposal. No seeds. No Production writes.
-- Aligns with logical contracts in master work order §6.

-- Logical objects (names may be adjusted at apply time after ledger check):
-- 1) commerce_integration_connections
--    tenant_id, program_id, provider, external_account_id, environment,
--    status, credential_ref, scopes, verified_at, last_success_at,
--    error_class, sync_cursor, created_at, updated_at, created_by
-- 2) commerce_integration_events (inbox)
--    connection_id, provider_event_id, canonical_type, occurred_at,
--    received_at, schema_version, payload_fingerprint, verification_result,
--    processing_status, correlation_id
-- 3) commerce_integration_products (canonical mapping)
--    tenant_id, connection_id, external_product_id, external_variant_id,
--    title, currency, price_minor, status, source_version, local_overrides jsonb
-- 4) RPCs (security definer, tenant-scoped): list/get connection,
--    begin_authorize (returns redirect metadata only), revoke_connection,
--    record_verified_event, list_import_candidates — all fail-closed.

-- Phase A ships TypeScript registry only. This file is the YES-pack candidate
-- for a future protected apply lane (Phase B+). Rollback = DROP new objects
-- only if never written with customer data; otherwise retain history.

SELECT 'cic_v1_schema_candidate_placeholder_no_ddl'::text AS note;
