-- READONLY VERIFY for Academy V4 learner identity and exam integrity. Does not write.
select
  (pg_get_functiondef('public._aac_org_metrics(uuid)'::regprocedure) like '%least(100, v_participation + 20)%') as readiness_numeric,
  (pg_get_functiondef('public._aac_org_metrics(uuid)'::regprocedure) not like '%''readiness_score'', null%') as readiness_not_null,
  (pg_get_functiondef('public.get_academy_dashboard()'::regprocedure) not like '%_aac_seed_paths%') as dashboard_seed_stopped,
  (pg_get_functiondef('public.generate_academy_briefing()'::regprocedure) not like '%_aac_seed_paths%') as briefing_seed_stopped,
  (to_regprocedure('public._csp_academy_training_identity()') is not null) as training_identity,
  (pg_get_functiondef('public._csp_academy_training_identity()'::regprocedure) like '%company_training%') as identity_relation_scoped,
  (pg_get_functiondef('public.csp_list_eligible_academy_courses(text)'::regprocedure) like '%_csp_academy_training_identity%') as catalog_uses_training_identity,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%exam_session_required%') as record_requires_session,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%issued_question_set_mismatch%') as record_requires_issued_set,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%learner_auth_user_id%') as record_persists_learner,
  (pg_get_functiondef('public.csp_begin_academy_exam_session(uuid,text,text,integer)'::regprocedure) like '%issued_positions%') as begin_issues_question_set,
  (pg_get_functiondef('public.csp_begin_academy_exam_session(uuid,text,text,integer)'::regprocedure) like '%_csp_academy_training_identity%') as begin_uses_training_identity,
  (pg_get_functiondef('public.csp_begin_academy_exam_session(uuid,text,text,integer)'::regprocedure) like '%''resumed'', true%') as begin_resumes_active_session,
  (to_regprocedure('public.csp_get_academy_exam_session_questions(text)') is not null) as session_questions_rpc,
  (pg_get_functiondef('public.csp_get_academy_exam_session_questions(text)'::regprocedure) like '%_csp_academy_training_identity%') as session_questions_use_identity,
  (to_regprocedure('public.csp_end_academy_exam_session(text)') is not null) as end_session_rpc,
  (pg_get_functiondef('public.csp_end_academy_exam_session(text)'::regprocedure) like '%auth.uid()%') as end_session_uses_auth_uid,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%p_answers ->>%') as record_scores_text_answers,
  (select attnotnull from pg_attribute
    where attrelid = 'public.csp_academy_attempts'::regclass and attname = 'partner_id' and not attisdropped
  ) = false as attempts_partner_nullable,
  (select attnotnull from pg_attribute
    where attrelid = 'public.csp_product_certifications'::regclass and attname = 'partner_id' and not attisdropped
  ) = false as certs_partner_nullable,
  (select exists (
    select 1 from pg_attribute
    where attrelid = 'public.csp_academy_active_exam_sessions'::regclass
      and attname = 'issued_positions' and not attisdropped
  )) as issued_positions_column,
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
