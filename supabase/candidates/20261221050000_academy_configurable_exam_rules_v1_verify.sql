-- READONLY VERIFY for Academy configurable exam rules V1.
-- Missing post-apply objects return false instead of writing.
select
  (to_regprocedure('public.set_academy_studio_exam_rules(uuid,integer,integer)') is not null) as setter_rpc,
  (to_regprocedure('public.set_academy_studio_course_product(uuid,text)') is not null) as product_setter_rpc,
  (to_regprocedure('public._academy_exam_required_correct(integer,integer)') is not null) as required_correct_helper,
  (exists (
    select 1 from pg_attribute
     where attrelid = 'public.academy_studio_courses'::regclass
       and attname = 'exam_question_count' and not attisdropped
  )) as studio_question_count_column,
  (exists (
    select 1 from pg_attribute
     where attrelid = 'public.csp_academy_active_exam_sessions'::regclass
       and attname = 'locked_pass_score' and not attisdropped
  )) as session_locked_pass_score,
  (exists (
    select 1 from pg_constraint
     where conrelid = 'public.academy_studio_courses'::regclass
       and conname = 'academy_studio_courses_passing_threshold_range'
  )) as studio_pass_mark_allows_zero,
  (exists (
    select 1 from pg_constraint
     where conrelid = 'public.csp_academy_courses'::regclass
       and conname = 'csp_academy_courses_pass_score_range'
  )) as csp_pass_mark_allows_zero,
  (coalesce((
     select pg_get_functiondef('public.csp_list_eligible_academy_courses(text)'::regprocedure)
            like '%c.pass_score%'
   ), false)) as catalog_returns_pass_score,
  (coalesce((
     select pg_get_functiondef('public.csp_list_eligible_academy_courses(text)'::regprocedure)
            not like '%greatest(1, ceil(c.pass_score%'
   ), false)) as catalog_does_not_force_one_correct,
  (coalesce((
     select pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
            like '%_academy_exam_required_correct%'
   ), false)) as attempt_uses_required_correct,
  (coalesce((
     select pg_get_functiondef('public.csp_sync_academy_studio_to_seller_catalog(uuid,text,text,text,uuid,text,text,boolean)'::regprocedure)
            not like '%greatest(1, least(100, coalesce(v_studio.passing_threshold, 80)))%'
   ), false)) as sync_does_not_force_min_one_or_eighty,
  (coalesce((
     select pg_get_functiondef('public._ast284_build_course_row(public.academy_studio_courses)'::regprocedure)
            like '%exam_question_count%'
   ), false)) as studio_row_returns_question_count,
  (coalesce((
     select pg_get_functiondef('public._ast284_build_course_row(public.academy_studio_courses)'::regprocedure)
            like '%csp_product_key%'
   ), false)) as studio_row_returns_product_key;
