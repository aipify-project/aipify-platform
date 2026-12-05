-- CANDIDATE ONLY — Staging recovery rollback for CIC foundation installed for Shopify durable compliance.
-- Target: auedugihkduoaikfusqe ONLY. Do not run on Production.
-- Does NOT create competing vaults. Does NOT touch Unonight PlatformV3.
-- Prefer rolling back durable compliance FIRST (20261205223000_*.rollback.sql).

begin;

-- Drop durable helpers if still present (safe if already rolled back).
drop function if exists public.process_shopify_compliance_request(uuid, boolean);
drop function if exists public.enqueue_shopify_compliance_request(text, text, text, text, jsonb, text, text, integer);
drop table if exists public.shopify_compliance_requests;

-- Secret-stream / state-consistency helpers introduced after Phase 260 (best-effort).
drop function if exists public._apsf260i_is_rotation_required_error(text);
-- Keep _apsf260i_compute_canonical_status if other Staging modules need it; only drop
-- when no other dependents exist. Staging Shopify pack recovery focuses on tables below.

drop index if exists public.app_portal_integration_vault_connection_active_idx;
drop index if exists public.app_portal_integration_connections_removed_idx;
drop index if exists public.app_portal_integration_connections_company_provider_active_uidx;

-- Phase 260 CIC foundation (Staging-only recovery). Soft-revoke history is dropped with tables.
drop table if exists public.app_portal_integration_audit_logs;
drop table if exists public.app_portal_integration_credential_vault;
drop table if exists public.app_portal_integration_connections;
drop table if exists public.app_portal_integration_providers;

drop function if exists public._apsf260i_require_integrations_admin();
drop function if exists public._apsf260i_mask_secret(text);

commit;
