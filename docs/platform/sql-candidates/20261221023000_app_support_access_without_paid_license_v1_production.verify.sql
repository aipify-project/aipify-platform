-- Production verify — no writes. Target qbcqoixhrvhnuwphefvw.
-- Protected SQL YES — no writes.
select jsonb_build_object(
  'support_access_skips_license_gate',
    position('_apsf260_require_app_access' in pg_get_functiondef('public._apsr271_access_context()'::regprocedure)) = 0,
  'support_access_uses_tenant_resolver',
    position('_app_resolve_customer_tenant_for_auth' in pg_get_functiondef('public._apsr271_access_context()'::regprocedure)) > 0,
  'support_access_has_customer_link_error',
    position('support_customer_link_missing' in pg_get_functiondef('public._apsr271_access_context()'::regprocedure)) > 0,
  'support_access_denies_suspended_customer',
    position('suspended' in pg_get_functiondef('public._apsr271_access_context()'::regprocedure)) > 0,
  'paid_app_access_still_requires_license',
    position('resolve_license_service_status' in pg_get_functiondef('public._apsf260_require_app_access()'::regprocedure)) > 0,
  'own_ticket_guard_preserved',
    position('created_by' in pg_get_functiondef('public._apsr271_can_view_request(uuid,uuid,jsonb)'::regprocedure)) > 0,
  'seller_company_helper_present',
    to_regprocedure('public._apsr271_company_for_seller_profile()') is not null
) as verify_support_access;
