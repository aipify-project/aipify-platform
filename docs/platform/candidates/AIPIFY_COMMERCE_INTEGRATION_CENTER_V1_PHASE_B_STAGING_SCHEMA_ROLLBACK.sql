-- AIPIFY_COMMERCE_INTEGRATION_CENTER_V1 — PHASE B STAGING ROLLBACK CANDIDATE
-- Target: Staging ONLY auedugihkduoaikfusqe
-- STATUS: CANDIDATE — DO NOT APPLY without exact owner YES.
-- Drops only CIC Phase B tables if empty of customer economic history.
-- Never delete commission/sale history from merchant ledger tables.

BEGIN;

DROP TABLE IF EXISTS public.commerce_integration_products;
DROP TABLE IF EXISTS public.commerce_integration_events;
DROP TABLE IF EXISTS public.commerce_integration_connections;

COMMIT;
