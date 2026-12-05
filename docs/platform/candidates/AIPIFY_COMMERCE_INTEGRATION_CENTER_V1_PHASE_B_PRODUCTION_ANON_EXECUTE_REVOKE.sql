-- AIPIFY_COMMERCE_INTEGRATION_CENTER_V1 — PHASE B PRODUCTION SUPPLEMENTAL
-- Close Supabase default-privilege anon EXECUTE on sealed RPC function.
-- Outside sealed schema/RPC YES scope (those candidates only REVOKE PUBLIC).
-- Target: Production ONLY qbcqoixhrvhnuwphefvw
-- STATUS: CANDIDATE — DO NOT APPLY without CIC_V1_PHASE_B_PRODUCTION_ANON_REVOKE_YES=1
-- Nondestructive: revoke only; preserves authenticated/service_role/postgres EXECUTE.
-- Does not recreate function, alter tables, or touch tenant data.

BEGIN;

REVOKE ALL ON FUNCTION public.list_commerce_integration_connections(uuid) FROM anon;

COMMIT;
