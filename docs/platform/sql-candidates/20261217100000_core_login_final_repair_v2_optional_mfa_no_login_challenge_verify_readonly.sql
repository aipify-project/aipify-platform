-- READONLY verify: CORE LOGIN FINAL REPAIR V2 posture
-- Expect: get_two_factor_status body contains "v_required and coalesce(v_settings.enabled"

select
  (pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%v_required%coalesce(v_settings.enabled%') as repair_v2_formula_present,
  (pg_get_functiondef('public.get_two_factor_status(text)'::regprocedure)
    like '%AIPIFY_CORE_LOGIN_FINAL_REPAIR_V2%') as repair_v2_comment_present,
  (pg_get_functiondef('public.user_requires_two_factor(uuid)'::regprocedure)
    like '%_tfa_is_platform_admin%') as platform_require_helper_present;
