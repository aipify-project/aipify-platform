/**
 * FAQ audience persistence gate.
 * Remains false until owner YES applies
 * supabase/migrations/20261941000000_platform_kompis_faq_audience_scope_v1.sql
 * and UI is flipped in a follow-up after verified Staging apply.
 */
export const PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED = false;
