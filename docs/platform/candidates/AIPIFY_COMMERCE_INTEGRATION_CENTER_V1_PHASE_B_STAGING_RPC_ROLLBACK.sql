-- CIC V1 Phase B Staging RPC rollback candidate
-- Staging ONLY. Drop list RPC only — retain connection tables/history.

BEGIN;
DROP FUNCTION IF EXISTS public.list_commerce_integration_connections(uuid);
COMMIT;
