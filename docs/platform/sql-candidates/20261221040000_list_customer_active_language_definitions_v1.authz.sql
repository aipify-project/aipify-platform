-- AUTHZ PLAN — Staging only after exact YES. Do not run against Production.
-- Read-only checks. No language activation. No German test write.

select
  has_function_privilege('anon', 'public.list_customer_active_language_definitions()', 'execute')
    as anon_can_execute,
  has_function_privilege('authenticated', 'public.list_customer_active_language_definitions()', 'execute')
    as authenticated_can_execute;

-- Expected after apply:
-- anon_can_execute = false
-- authenticated_can_execute = true
-- Unauthenticated callers must fail closed.
