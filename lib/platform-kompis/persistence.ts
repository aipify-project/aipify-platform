/**
 * FAQ audience persistence gate.
 * Remains false until owner YES applies the V2 candidate:
 * supabase/migrations/candidates/20261204170000_platform_kompis_faq_audience_scope_v2.sql
 * (mirrored at docs/platform/sql-candidates/...) and Staging verification passes.
 * Candidate is outside the ordinary migration apply queue on purpose.
 */
export const PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED = false;
