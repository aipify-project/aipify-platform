-- VERIFY for csp_academy_approval_gate_v1
select
  (to_regprocedure('public._csp_academy_status_training(text)') is not null) as training_helper_present,
  (
    position('applied' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) = 0
    and position('pending' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) = 0
    and position('certification_required' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) = 0
    and position('approved' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) > 0
    and position('in_academy' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) > 0
    and position('certified' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) > 0
  ) as training_requires_approval,
  (select count(*) from public.csp_academy_questions) as csp_questions,
  (select count(*) from public.csp_academy_courses) as csp_courses,
  (to_regprocedure('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)') is not null) as exam_attempt_preserved,
  has_function_privilege('anon', 'public._csp_academy_status_training(text)', 'execute') as training_anon_execute,
  has_function_privilege('authenticated', 'public._csp_academy_status_training(text)', 'execute') as training_authenticated_execute;
