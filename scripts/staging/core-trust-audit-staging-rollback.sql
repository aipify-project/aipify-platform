-- ROLLBACK — Core Trust Audit Staging parity
-- Forward: supabase/migrations/candidates/20261204240000_core_trust_audit_events_staging_parity_v1.sql
-- Target: auedugihkduoaikfusqe ONLY. production=NO.
-- WARNING: drops audit history created after forward apply. Prefer archive before rollback.

begin;

drop trigger if exists trust_audit_events_immutable on public.trust_audit_events;
drop function if exists public.record_trust_audit_event(uuid, text, text, text, text, text, uuid, jsonb);
drop function if exists public._trust_audit_immutable();
drop table if exists public.trust_audit_events;

commit;
