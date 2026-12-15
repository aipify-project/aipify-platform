-- =============================================================================
-- PREPARED_ONLY rollback / recovery for aipify_connect_core_contracts_v1.sql
-- Nondestructive preference: drop only empty Connect foundation tables created
-- by the candidate. Do not apply without owner YES naming this rollback file.
-- =============================================================================

begin;

drop table if exists public.connect_jobs;
drop table if exists public.connect_sync_checkpoints;
drop table if exists public.connect_event_dedupe;

commit;
