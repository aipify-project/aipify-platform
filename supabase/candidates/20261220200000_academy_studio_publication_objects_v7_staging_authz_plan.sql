-- Staging authorization plan for V7. Run only after
-- YES_STAGING_ACADEMY_STUDIO_PUBLICATION_OBJECTS_V7 and FORWARD+VERIFY.
-- Uses existing Staging identities. Do not create users. Do not run on Production.
-- Replace the three jwt subjects at execution time from authorized Staging
-- fixtures already present. Do not write those identities into reports.

-- Required session claims before each call:
--   select set_config('request.jwt.claim.sub', '<existing-auth-user-id>', true);
--   select set_config('request.jwt.claim.role', 'authenticated', true);
--   set local role authenticated;

-- NEGATIVE: ordinary learner cannot publish notifications
--   select public.notify_academy_course_published(
--     '<published-course-id>'::uuid, 'ignored', 'platform', '/ignored'
--   );
--   expected: Not authorized / Unauthorized. presence_notifications unchanged.

-- NEGATIVE: company administrator cannot operate across tenants
--   as company admin of issuer A, call unpublish/archive/module/category
--   against a course or category owned by issuer B.
--   expected: Not authorized. Target course status and modules unchanged.

-- NEGATIVE: suspended or unauthorized learner cannot continue
--   as a suspended seller or inactive organization member, call
--   list_academy_learner_studio_courses, enroll_academy_studio_course,
--   record_academy_studio_lesson_progress, complete_academy_studio_course
--   for a protected published course.
--   expected: empty catalog and course_unavailable. Existing progress unchanged.

-- POSITIVE: authorized publisher notify
--   as the course issuer publisher, publish remains the only notify path.
--   recipient scope follows the stored course issuer/audience, not client args.

-- POSITIVE: eligible learner
--   catalog lists only audience/role/program matched published courses.
--   enroll/progress/complete succeed only while current access remains true.

-- PRESERVATION
select
  (select count(*) from public.csp_academy_questions) as csp_questions,
  (select count(*) from public.csp_academy_courses) as csp_courses,
  (select count(*) from public.academy_studio_courses) as studio_courses,
  (select count(*) from public.academy_studio_modules) as studio_modules,
  (select count(*) from public.academy_studio_certifications) as studio_certificates,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'csp_record_academy_attempt'
  ) as exam_attempt_preserved,
  (to_regprocedure('public.get_academy_dashboard()') is not null) as dashboard_preserved;
