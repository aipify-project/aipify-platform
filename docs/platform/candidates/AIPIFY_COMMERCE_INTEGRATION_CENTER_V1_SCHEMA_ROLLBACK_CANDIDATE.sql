-- AIPIFY_COMMERCE_INTEGRATION_CENTER_V1 — ROLLBACK / RECOVERY CANDIDATE
-- STATUS: CANDIDATE ONLY — DO NOT APPLY without exact owner YES.
-- Phase A schema candidate contains no applied DDL (placeholder SELECT only).
-- If a future applied migration creates CIC tables, rollback must:
--   1) Stop adapters and webhook routes
--   2) Revoke credentials via vault rotation path
--   3) Retain economic history (sales/commission) — never hard-delete
--   4) Drop only empty CIC connection/event/product tables when unused
-- This file documents intent; Phase A requires no destructive recovery.

SELECT 'cic_v1_schema_rollback_candidate_no_op'::text AS note;
