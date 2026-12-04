/**
 * FAQ audience persistence gate.
 * Remains false until owner YES applies the V3 candidate:
 * supabase/migrations/candidates/20261204183000_platform_kompis_faq_audience_scope_v3.sql
 * and Staging verification passes. Outside ordinary migration apply queue.
 */
export const PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED = false;
