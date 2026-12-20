-- ROLLBACK CANDIDATE for 20261220120000_academy_studio_publication_objects_v6.sql
-- Drops V6-only publication controls. Leaves additive category/progress tables
-- and existing Academy records, certificates, and seller catalog rows.
-- Restores the original four-locale language check only when no extra
-- languages have been stored.

drop function if exists public.list_academy_studio_certificates(text);
drop function if exists public.list_academy_studio_participants(text);
drop function if exists public.record_academy_studio_lesson_progress(uuid, uuid);
drop function if exists public.reorder_academy_studio_modules(uuid, uuid[]);
drop function if exists public.delete_academy_studio_module(uuid);
drop function if exists public.upsert_academy_studio_module(uuid, text, uuid, text, jsonb, integer, integer);
drop function if exists public._academy_studio_require_course_write(uuid);
drop function if exists public._academy_studio_sanitize_module_content(jsonb);
drop function if exists public._academy_studio_safe_http_url(text);
drop function if exists public.archive_academy_studio_course(uuid);
drop function if exists public.unpublish_academy_studio_course(uuid);
drop function if exists public.archive_academy_studio_category(text, uuid);
drop function if exists public.update_academy_studio_category(text, uuid, text, text, integer);
drop function if exists public.notify_academy_course_published(uuid, text, text, text);
drop function if exists public.complete_academy_studio_course(uuid);
drop function if exists public.enroll_academy_studio_course(uuid);
drop function if exists public.list_academy_learner_studio_courses();
drop function if exists public.assign_academy_studio_course_category(uuid, uuid);
drop function if exists public.upsert_academy_studio_category(text, text, text);
drop function if exists public.list_academy_studio_categories(text);
drop function if exists public._academy_v2_caller_organization_id();

do $restore_language$
begin
  if not exists (
    select 1
    from public.academy_studio_courses
    where language not in ('en', 'no', 'sv', 'da')
  ) then
    alter table public.academy_studio_courses
      drop constraint if exists academy_studio_courses_language_check;
    alter table public.academy_studio_courses
      add constraint academy_studio_courses_language_check
      check (language in ('en', 'no', 'sv', 'da'));
  end if;
end
$restore_language$;
