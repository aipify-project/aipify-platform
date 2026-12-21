-- AUTHZ PLAN — Staging only after exact YES. Do not run against Production.
-- Read-only checks. No language activation. No German test write.
-- Missing RPC returns false/false instead of raising.

select
  case
    when to_regprocedure('public.list_customer_active_language_definitions()') is null then false
    else has_function_privilege('anon', 'public.list_customer_active_language_definitions()', 'execute')
  end as anon_can_execute,
  case
    when to_regprocedure('public.list_customer_active_language_definitions()') is null then false
    else has_function_privilege('authenticated', 'public.list_customer_active_language_definitions()', 'execute')
  end as authenticated_can_execute;

-- Expected after apply:
-- anon_can_execute = false
-- authenticated_can_execute = true
-- Unauthenticated callers must fail closed.
