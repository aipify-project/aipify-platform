-- Production authorization checks — run AFTER support-access SQL is applied.
-- No writes. Does not impersonate customer users.
select jsonb_build_object(
  'support_access_skips_license_gate',
    position('_apsf260_require_app_access' in pg_get_functiondef('public._apsr271_access_context()'::regprocedure)) = 0,
  'support_access_denies_suspended_customer',
    position('suspended' in pg_get_functiondef('public._apsr271_access_context()'::regprocedure)) > 0,
  'paid_app_access_still_requires_license',
    position('resolve_license_service_status' in pg_get_functiondef('public._apsf260_require_app_access()'::regprocedure)) > 0,
  'own_ticket_guard_preserved',
    position('created_by' in pg_get_functiondef('public._apsr271_can_view_request(uuid,uuid,jsonb)'::regprocedure)) > 0,
  'list_still_uses_access_context',
    position('_apsr271_access_context' in pg_get_functiondef('public.list_app_portal_support_requests(text,text,text,text)'::regprocedure)) > 0,
  'create_still_uses_access_context',
    position('_apsr271_access_context' in pg_get_functiondef('public.create_app_portal_support_request(text,text,text,text,text)'::regprocedure)) > 0,
  'authenticated_can_execute_access_context',
    has_function_privilege('authenticated', 'public._apsr271_access_context()', 'execute'),
  'anon_cannot_execute_access_context',
    not has_function_privilege('anon', 'public._apsr271_access_context()', 'execute')
) as support_authz;
