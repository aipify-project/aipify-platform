-- READONLY VERIFY for Academy V3. Does not write.
select
  (to_regclass('public.academy_settings') is not null) as academy_settings,
  (to_regprocedure('public.get_academy_dashboard()') is not null) as get_academy_dashboard,
  (pg_get_functiondef('public.get_academy_dashboard()'::regprocedure) not like '%_aac_seed_paths%') as dashboard_seed_stopped,
  (pg_get_functiondef('public.generate_academy_briefing()'::regprocedure) not like '%_aac_seed_paths%') as briefing_seed_stopped,
  (pg_get_functiondef('public._ast284_seed_if_empty()'::regprocedure) not like '%Growth Partner Onboarding%') as studio_seed_stopped,
  (to_regprocedure('public.list_academy_learner_studio_courses()') is not null) as studio_learner_catalog,
  (to_regprocedure('public.enroll_academy_studio_course(uuid)') is not null) as studio_enroll,
  (to_regprocedure('public.complete_academy_studio_course(uuid)') is not null) as studio_complete,
  (to_regprocedure('public.notify_academy_course_published(uuid,text,text,text)') is not null) as studio_notify,
  (to_regclass('public.academy_studio_categories') is not null) as studio_categories,
  (select count(*) from public.csp_academy_courses
    where published = true
      and issuer_kind = 'platform'
      and course_key in ('kompis_bedrift_v1', 'kompis_web_v1', 'sales_partner_v1')
  ) as preserved_platform_course_keys,
  (select count(*) from public.csp_academy_questions q
    join public.csp_academy_courses c on c.id = q.course_id
    where c.issuer_kind = 'platform'
      and c.course_key in ('kompis_bedrift_v1', 'kompis_web_v1', 'sales_partner_v1')
  ) as preserved_platform_questions;
