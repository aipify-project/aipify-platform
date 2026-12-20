-- VERIFY for academy_studio_publication_objects_v7
-- Object existence is necessary but not sufficient. Authorization body checks
-- and preservation counts are required. Live positive/negative caller tests
-- run from the Staging authz plan after the exact Staging YES.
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
  (to_regprocedure('public._academy_studio_learner_may_access(uuid)') is not null) as learner_access_helper,
  (to_regprocedure('public._academy_studio_user_may_access(uuid,uuid)') is not null) as user_access_helper,
  (
    position('_ast284_require_studio_write' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) > 0
    and position('_academy_studio_require_course_write' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) > 0
    and position('v_issuer' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) > 0
    and position('_academy_studio_user_may_access' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) > 0
    and position('coalesce(p_issuer_kind' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) = 0
  ) as notify_derives_issuer_and_requires_publisher,
  (
    position('_academy_studio_user_aipify_seller' in pg_get_functiondef('public._academy_studio_audience_matches_user(text,uuid,uuid)'::regprocedure)) > 0
    and position('company_sellers' in pg_get_functiondef('public._academy_studio_audience_matches_user(text,uuid,uuid)'::regprocedure)) > 0
    and position('_academy_studio_user_is_org_member' in pg_get_functiondef('public._academy_studio_audience_matches_user(text,uuid,uuid)'::regprocedure)) > 0
  ) as audience_requires_program_or_role,
  (
    position('_academy_studio_learner_may_access' in pg_get_functiondef('public.list_academy_learner_studio_courses()'::regprocedure)) > 0
    and position('_academy_studio_learner_may_access' in pg_get_functiondef('public.enroll_academy_studio_course(uuid)'::regprocedure)) > 0
    and position('_academy_studio_learner_may_access' in pg_get_functiondef('public.complete_academy_studio_course(uuid)'::regprocedure)) > 0
    and position('_academy_studio_learner_may_access' in pg_get_functiondef('public.record_academy_studio_lesson_progress(uuid,uuid)'::regprocedure)) > 0
  ) as learner_access_rechecked,
  (
    position('for update' in lower(pg_get_functiondef('public.reorder_academy_studio_modules(uuid,uuid[])'::regprocedure))) > 0
    and position('module_reorder_incomplete' in pg_get_functiondef('public.reorder_academy_studio_modules(uuid,uuid[])'::regprocedure)) > 0
  ) as reorder_atomic,
  (
    position('_academy_studio_require_surface_write' in pg_get_functiondef('public.upsert_academy_studio_category(text,text,text)'::regprocedure)) > 0
  ) as category_surface_write_gated,
  (
    select pg_get_constraintdef(oid)
    from pg_constraint
    where conname = 'academy_studio_courses_language_check'
    limit 1
  ) as language_check,
  (to_regprocedure('public.get_academy_dashboard()') is not null) as dashboard_untouched_present,
  (select count(*) from public.csp_academy_courses) as csp_courses,
  (select count(*) from public.csp_academy_questions) as csp_questions,
  (select count(*) from public.academy_studio_courses) as studio_courses,
  (select count(*) from public.academy_studio_modules) as studio_modules,
  (
    position('applied' in pg_get_functiondef('public._academy_studio_status_training(text)'::regprocedure)) = 0
    and position('certification_required' in pg_get_functiondef('public._academy_studio_status_training(text)'::regprocedure)) = 0
    and position('approved' in pg_get_functiondef('public._academy_studio_status_training(text)'::regprocedure)) > 0
  ) as seller_training_requires_approval,
  (
    position('u.company_id' in pg_get_functiondef('public._academy_studio_user_is_org_member(uuid,uuid)'::regprocedure)) = 0
    and position('u.company_id' in pg_get_functiondef('public._academy_studio_user_org_role(uuid,uuid)'::regprocedure)) = 0
    and position('u.company_id' in pg_get_functiondef('public._academy_studio_user_org_id(uuid)'::regprocedure)) = 0
    and position('ou.status = ''active''' in pg_get_functiondef('public._academy_studio_user_is_org_member(uuid,uuid)'::regprocedure)) > 0
    and position('u.company_id' in pg_get_functiondef('public._ast284_caller_company_organization_id()'::regprocedure)) = 0
    and position('_academy_studio_caller_is_company_admin' in pg_get_functiondef('public._academy_studio_require_course_write(uuid)'::regprocedure)) > 0
  ) as membership_requires_active_organization_users,
  (
    position('_academy_studio_user_matches_any_org' in pg_get_functiondef('public._academy_studio_user_may_access(uuid,uuid)'::regprocedure)) > 0
    and position('_academy_studio_user_company_seller(p_user, null)' in pg_get_functiondef('public._academy_studio_user_matches_any_org(text,uuid)'::regprocedure)) > 0
    and position('_academy_studio_user_seller_blocked' in pg_get_functiondef('public._academy_studio_user_company_seller(uuid,uuid)'::regprocedure)) = 0
  ) as platform_company_sellers_use_any_authorized_membership,
  (
    position('recipient_scope' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) > 0
    and position('eligible_learners' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) > 0
    and position('_academy_studio_notification_visible' in pg_get_functiondef('public.list_presence_notifications(integer,boolean)'::regprocedure)) > 0
    and position('_academy_studio_notification_visible' in pg_get_functiondef('public.list_presence_notification_inbox(text,integer,integer)'::regprocedure)) > 0
  ) as notification_recipient_scope_and_listing,
  (
    position('_academy_studio_learner_may_access' in pg_get_functiondef('public.record_academy_studio_action(text,jsonb)'::regprocedure)) > 0
    and position('assessment_required' in pg_get_functiondef('public.record_academy_studio_action(text,jsonb)'::regprocedure)) > 0
    and position('p_payload->>''score''' in pg_get_functiondef('public.record_academy_studio_action(text,jsonb)'::regprocedure)) = 0
    and position('_academy_studio_caller_is_company_admin' in pg_get_functiondef('public.record_academy_studio_action(text,jsonb)'::regprocedure)) > 0
    and position('_academy_studio_user_may_access' in pg_get_functiondef('public.get_academy_studio_center(text)'::regprocedure)) > 0
    and position('_academy_studio_user_aipify_seller' in pg_get_functiondef('public.get_academy_studio_center(text)'::regprocedure)) > 0
    and to_regprocedure('public._academy_studio_require_company_course_admin(uuid)') is not null
  ) as studio_action_and_center_authorized,
  has_function_privilege('anon', 'public.notify_academy_course_published(uuid,text,text,text)', 'execute') as notify_anon_execute,
  has_function_privilege('authenticated', 'public.notify_academy_course_published(uuid,text,text,text)', 'execute') as notify_authenticated_execute;
