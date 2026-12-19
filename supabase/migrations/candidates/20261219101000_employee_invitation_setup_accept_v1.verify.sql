select
  to_regprocedure('public.accept_organization_employee_invitation(text)') is not null as accept_present,
  (pg_get_functiondef('public.accept_organization_employee_invitation(text)'::regprocedure)
    like '%email_mismatch%') as email_bind_present,
  (pg_get_functiondef('public.accept_organization_employee_invitation(text)'::regprocedure)
    not like '%company_id =%') as home_company_not_rewritten;
