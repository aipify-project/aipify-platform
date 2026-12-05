-- ROLLBACK / recovery for Email Studio V1 persistence candidate
-- Nondestructive preference: drop only objects created by the candidate.
-- Does not touch Sales Partner templates, outbox, or transport.

begin;

drop index if exists public.email_studio_template_versions_org_idx;
drop index if exists public.email_studio_template_versions_one_draft_uidx;
drop index if exists public.email_studio_template_versions_one_active_uidx;
drop table if exists public.email_studio_template_versions;

commit;
