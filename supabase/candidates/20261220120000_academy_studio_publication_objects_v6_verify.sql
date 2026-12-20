-- VERIFY for academy_studio_publication_objects_v6
select
  (to_regclass('public.academy_studio_categories') is not null) as studio_categories,
  (to_regclass('public.academy_studio_course_progress') is not null) as studio_progress,
  (to_regprocedure('public.list_academy_studio_categories(text)') is not null) as list_categories,
  (to_regprocedure('public.upsert_academy_studio_category(text,text,text)') is not null) as upsert_category,
  (to_regprocedure('public.update_academy_studio_category(text,uuid,text,text,integer)') is not null) as update_category,
  (to_regprocedure('public.archive_academy_studio_category(text,uuid)') is not null) as archive_category,
  (to_regprocedure('public.assign_academy_studio_course_category(uuid,uuid)') is not null) as assign_category,
  (to_regprocedure('public.list_academy_learner_studio_courses()') is not null) as learner_catalog,
  (to_regprocedure('public.enroll_academy_studio_course(uuid)') is not null) as enroll_course,
  (to_regprocedure('public.complete_academy_studio_course(uuid)') is not null) as complete_course,
  (to_regprocedure('public.notify_academy_course_published(uuid,text,text,text)') is not null) as notify_publish,
  (to_regprocedure('public.unpublish_academy_studio_course(uuid)') is not null) as unpublish_course,
  (to_regprocedure('public.archive_academy_studio_course(uuid)') is not null) as archive_course,
  (to_regprocedure('public.upsert_academy_studio_module(uuid,text,uuid,text,jsonb,integer,integer)') is not null) as upsert_module,
  (to_regprocedure('public.delete_academy_studio_module(uuid)') is not null) as delete_module,
  (to_regprocedure('public.reorder_academy_studio_modules(uuid,uuid[])') is not null) as reorder_modules,
  (to_regprocedure('public.record_academy_studio_lesson_progress(uuid,uuid)') is not null) as lesson_progress,
  (to_regprocedure('public.list_academy_studio_participants(text)') is not null) as list_participants,
  (to_regprocedure('public.list_academy_studio_certificates(text)') is not null) as list_certificates,
  (
    select pg_get_constraintdef(oid)
    from pg_constraint
    where conname = 'academy_studio_courses_language_check'
    limit 1
  ) as language_check,
  (to_regprocedure('public.get_academy_dashboard()') is not null) as dashboard_untouched_present,
  (select count(*) from public.csp_academy_courses) as csp_courses,
  (select count(*) from public.csp_academy_questions) as csp_questions;
