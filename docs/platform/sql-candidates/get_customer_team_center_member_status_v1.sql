-- PREPARED_ONLY — do not apply until exact owner Staging/Production YES.
-- AIPIFY — get_customer_team_center member status from organization_users V1
--
-- PURPOSE
--   Stop hardcoding members.status = 'active' so suspend_organization_user
--   results are visible in Team Center without inventing a parallel membership model.
--
-- EFFECTS (when applied)
--   REPLACE public.get_customer_team_center() body only:
--     members.status := coalesce(ou.status, 'active')
--     members.role   := coalesce(nullif(ou.role, ''), u.role)
--   Join organization_users on user_id + organization_id = tenant (customers.id)
--
-- NON-EFFECTS
--   Does NOT change suspend/update role RPCs
--   Does NOT enable invite email delivery
--   Does NOT alter RLS policies or grants beyond existing EXECUTE to authenticated
--   Does NOT write Production test data
--
-- DEPENDS ON
--   public.users(company_id, auth_user_id, full_name, role, created_at)
--   public.organization_users(organization_id, user_id, role, status)
--   public.team_invitations(customer_id, …)
--   public._presence_tenant_for_auth()
--   public.has_organization_permission('users.view')
--   public._app_is_non_production_identity(...)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES
-- ROLLBACK
--   Restore prior get_customer_team_center from
--   supabase/migrations/20261936000000_app_production_experience_consistency_v1.sql
--   (hardcoded status 'active')
--
-- LOCAL DISPOSABLE PG: verify replace compiles; no apply to Staging/Production here.

create or replace function public.get_customer_team_center()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_company_id uuid;
begin
  if not public.has_organization_permission('users.view') then
    raise exception 'Permission denied: users.view';
  end if;

  v_tenant_id := public._presence_tenant_for_auth();
  if v_tenant_id is null then
    return jsonb_build_object('has_customer', false);
  end if;

  select c.company_id into v_company_id
  from public.customers c
  where c.id = v_tenant_id;

  return jsonb_build_object(
    'has_customer', true,
    'members', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'id', u.id,
        'name', u.full_name,
        'email', coalesce(au.email, ''),
        'role', coalesce(nullif(ou.role, ''), u.role),
        'status', coalesce(nullif(ou.status, ''), 'active')
      ) order by u.created_at)
      from public.users u
      left join auth.users au on au.id = u.auth_user_id
      left join public.organization_users ou
        on ou.user_id = u.id
       and ou.organization_id = v_tenant_id
      where u.company_id = v_company_id
        and not public._app_is_non_production_identity(coalesce(au.email, ''), coalesce(u.full_name, ''))),
      '[]'::jsonb
    ),
    'invitations', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'id', ti.id,
        'email', ti.email,
        'role', ti.role,
        'status', ti.status,
        'created_at', ti.created_at
      ) order by ti.created_at desc)
      from public.team_invitations ti
      where ti.customer_id = v_tenant_id
        and not public._app_is_non_production_identity(coalesce(ti.email, ''), '')),
      '[]'::jsonb
    )
  );
end;
$$;

grant execute on function public.get_customer_team_center() to authenticated;
