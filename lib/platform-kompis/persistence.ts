/**
 * FAQ audience persistence gate.
 * Remains false until owner YES applies the V3 final sealed candidate:
 * supabase/migrations/candidates/20261204194500_platform_kompis_faq_audience_scope_v3_final.sql
 * and Staging verification (SQL + synthetic negative DB probes) passes.
 * Outside ordinary migration apply queue. No Production write testing in that pack.
 */
export const PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED = false;
