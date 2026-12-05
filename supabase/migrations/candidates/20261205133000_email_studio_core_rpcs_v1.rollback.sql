-- Rollback Email Studio Core RPCs V1 (nondestructive to version rows)

begin;

drop function if exists public.list_email_studio_version_history(text, text, uuid, int);
drop function if exists public.get_email_studio_working_version(text, text, uuid);

commit;
