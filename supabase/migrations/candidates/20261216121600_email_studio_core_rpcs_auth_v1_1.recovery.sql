-- RECOVERY for Email Studio V1.1 Core RPCs — drops functions only.
-- Does NOT touch email_studio_template_versions rows or retired tables.

begin;

drop function if exists public.save_email_studio_draft(
  text, text, text, text, text, text, text, text, text, jsonb, uuid, text
);
drop function if exists public.list_email_studio_version_history(text, text, uuid, int);
drop function if exists public.get_email_studio_working_version(text, text, uuid);
drop function if exists public._email_studio_assert_program_scope(uuid, uuid);
drop function if exists public._email_studio_require_write_role();
drop function if exists public._email_studio_require_org_context();

commit;
