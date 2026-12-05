-- AIPIFY_COMMERCE_INTEGRATION_CENTER_V1 — PHASE B PRODUCTION ANON REVOKE ROLLBACK
-- Restores Supabase-default anon EXECUTE if supplemental revoke must be undone.
-- Target: Production ONLY qbcqoixhrvhnuwphefvw
-- Prefer leaving anon without EXECUTE; use only for recovery after mistaken revoke.

BEGIN;

GRANT EXECUTE ON FUNCTION public.list_commerce_integration_connections(uuid) TO anon;

COMMIT;
