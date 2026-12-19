-- Verify employee invitation setup accept V2. Read-only.

select jsonb_build_object(
  'invitations_table', to_regclass('public.organization_employee_invitations') is not null,
  'profiles_table', to_regclass('public.organization_employee_profiles') is not null,
  'accept_fn', to_regprocedure('public.accept_organization_employee_invitation(text)') is not null,
  'email_bind', (
    select pg_get_functiondef(p.oid) like '%email_mismatch%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'accept_organization_employee_invitation'
  ),
  'provisions_missing_home_user', (
    select pg_get_functiondef(p.oid) like '%inviting_company_missing%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'accept_organization_employee_invitation'
  ),
  'suspended_membership_protected', (
    select pg_get_functiondef(p.oid) like '%membership_suspended%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'accept_organization_employee_invitation'
  )
) as verify;
