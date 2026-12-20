-- READONLY VERIFY for Academy V4 Production combined parity and dual-gate pack.
-- Missing post-apply functions return false instead of erroring, so this file
-- can be used as a pre-apply baseline without writing.
select
  (pg_get_functiondef('public._aac_org_metrics(uuid)'::regprocedure) like '%least(100, v_participation + 20)%') as readiness_numeric,
  (pg_get_functiondef('public._aac_org_metrics(uuid)'::regprocedure) not like '%''readiness_score'', null%') as readiness_not_null,
  (pg_get_functiondef('public.get_academy_dashboard()'::regprocedure) not like '%_aac_seed_paths%') as dashboard_seed_stopped,
  (pg_get_functiondef('public.generate_academy_briefing()'::regprocedure) not like '%_aac_seed_paths%') as briefing_seed_stopped,
  (pg_get_functiondef('public._ast284_seed_if_empty()'::regprocedure) not like '%Growth Partner Onboarding%') as studio_seed_stopped,
  (to_regprocedure('public._csp_academy_training_identity()') is not null) as training_identity,
  (coalesce((
     select pg_get_functiondef(p.oid) like '%company_training%'
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = '_csp_academy_training_identity'
      limit 1
   ), false)) as identity_relation_scoped,
  (pg_get_functiondef('public.csp_list_eligible_academy_courses(text)'::regprocedure) like '%_csp_academy_training_identity%') as catalog_uses_training_identity,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%exam_session_required%') as record_requires_session,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%issued_question_set_mismatch%') as record_requires_issued_set,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%learner_auth_user_id%') as record_persists_learner,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%growth_partner_app_profiles%') as record_syncs_growth_certification,
  (pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure) like '%certification_status = ''passed''%') as record_sets_growth_certification_passed,
  (pg_get_functiondef('public.csp_begin_academy_exam_session(uuid,text,text,integer)'::regprocedure) like '%issued_positions%') as begin_issues_question_set,
  (pg_get_functiondef('public.csp_begin_academy_exam_session(uuid,text,text,integer)'::regprocedure) like '%_csp_academy_training_identity%') as begin_uses_training_identity,
  (to_regprocedure('public.csp_get_academy_exam_session_questions(text)') is not null) as session_questions_rpc,
  (to_regprocedure('public._csp_academy_bind_learner_certifications()') is not null) as learner_cert_bind,
  (to_regprocedure('public.csp_sync_academy_learner_certification()') is not null) as learner_cert_sync,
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
