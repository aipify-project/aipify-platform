-- READONLY VERIFY for Academy V4 dual-gate certification sync. Does not write.
select
  (to_regprocedure('public._csp_academy_training_identity()') is not null) as training_identity,
  (to_regprocedure('public._csp_academy_bind_learner_certifications()') is not null) as learner_cert_bind,
  (to_regprocedure('public.csp_sync_academy_learner_certification()') is not null) as learner_cert_sync,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
     like '%growth_partner_app_profiles%') as record_syncs_growth_certification,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
     like '%certification_status = ''passed''%') as record_sets_growth_certification_passed,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
     like '%certification_status in (''pending'', ''in_progress'')%') as record_syncs_open_growth_cert_only,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
     like '%exam_session_required%') as record_requires_session,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
     like '%issued_question_set_mismatch%') as record_requires_issued_set,
  (pg_get_functiondef('public.get_academy_dashboard()'::regprocedure) not like '%_aac_seed_paths%') as dashboard_seed_stopped,
  (pg_get_functiondef('public._aac_org_metrics(uuid)'::regprocedure) like '%least(100, v_participation + 20)%') as readiness_numeric,
  (select count(*) from public.csp_academy_courses
    where published = true
      and issuer_kind = 'platform'
      and course_key in ('kompis_bedrift_v1', 'kompis_web_v1', 'sales_partner_v1')
  ) as preserved_platform_course_keys,
  (select count(*) from public.csp_academy_questions q
    join public.csp_academy_courses c on c.id = q.course_id
    where c.issuer_kind = 'platform'
      and c.course_key in ('kompis_bedrift_v1', 'kompis_web_v1', 'sales_partner_v1')
  ) as preserved_platform_questions,
  (select count(*) from public.csp_academy_questions q
    join public.csp_academy_courses c on c.id = q.course_id
    where c.issuer_kind = 'platform'
      and c.course_key in ('kompis_bedrift_v1', 'kompis_web_v1', 'sales_partner_v1')
  ) = 65 as preserved_platform_questions_65;
