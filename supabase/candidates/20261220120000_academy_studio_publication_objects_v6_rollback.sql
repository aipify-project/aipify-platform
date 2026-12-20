-- ROLLBACK CANDIDATE for 20261220120000_academy_studio_publication_objects_v6.sql
-- Drops V6-only publication controls. Leaves additive category/progress tables
-- and existing Academy records, certificates, and seller catalog rows.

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
