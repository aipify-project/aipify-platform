-- Verify employee invitation setup accept V3. Read-only.

select jsonb_build_object(
  'invitations_table', to_regclass('public.organization_employee_invitations') is not null,
  'profiles_table', to_regclass('public.organization_employee_profiles') is not null,
  'helper_departments', to_regclass('public.organization_departments') is not null,
  'helper_roles', to_regclass('public.organization_custom_roles') is not null,
  'helper_locations', to_regclass('public.organization_locations') is not null,
  'helper_teams', to_regclass('public.organization_teams') is not null,
  'accept_fn', to_regprocedure('public.accept_organization_employee_invitation(text)') is not null,
  'email_bind', (
    select pg_get_functiondef(p.oid) like '%email_mismatch%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'accept_organization_employee_invitation'
  ),
  'account_authorized', (
    select pg_get_functiondef(p.oid) like '%_irp_user_account_ok%'
       and pg_get_functiondef(p.oid) like '%account_not_authorized%'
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
  ),
  'inv_rls', (select relrowsecurity from pg_class where oid = 'public.organization_employee_invitations'::regclass),
  'prof_rls', (select relrowsecurity from pg_class where oid = 'public.organization_employee_profiles'::regclass),
  'inv_org_idx', exists(select 1 from pg_indexes where schemaname='public' and indexname='organization_employee_invitations_org_idx'),
  'prof_email_idx', exists(select 1 from pg_indexes where schemaname='public' and indexname='organization_employee_profiles_org_email_idx'),
  'prof_status_idx', exists(select 1 from pg_indexes where schemaname='public' and indexname='organization_employee_profiles_org_status_idx'),
  'prof_user_idx', exists(select 1 from pg_indexes where schemaname='public' and indexname='organization_employee_profiles_org_user_idx'),
  'prof_team_idx', exists(select 1 from pg_indexes where schemaname='public' and indexname='organization_employee_profiles_team_idx'),
  'service_role_select_inv', has_table_privilege('service_role', 'public.organization_employee_invitations', 'select'),
  'service_role_select_prof', has_table_privilege('service_role', 'public.organization_employee_profiles', 'select'),
  'anon_select_inv', has_table_privilege('anon', 'public.organization_employee_invitations', 'select'),
  'authenticated_select_inv', has_table_privilege('authenticated', 'public.organization_employee_invitations', 'select'),
  'inv_department_fk', exists(select 1 from pg_constraint where conname='organization_employee_invitations_department_id_fkey'),
  'prof_team_fk', exists(select 1 from pg_constraint where conname='organization_employee_profiles_team_id_fkey')
) as verify;
