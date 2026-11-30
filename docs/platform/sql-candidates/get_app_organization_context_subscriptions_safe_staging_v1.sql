-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_GET_APP_ORGANIZATION_CONTEXT_SUBSCRIPTIONS_SAFE_V1
-- Environment: Staging auedugihkduoaikfusqe ONLY (verify Production separately)
-- Forbidden: auth.users · Stripe · public chain · fixture data · Production without twin YES
--
-- PURPOSE
--   Staging get_app_organization_context() currently hard-fails when
--   public.subscriptions (and optionally organization_subscriptions /
--   organization_app_license_state) are absent — even LEFT JOIN cannot
--   parse a missing relation. That blocks appearance upsert/get which catch
--   the exception as unauthorized.
--
--   This candidate preserves live context_version=3 resolver behaviour and
--   only makes plan/license reads relation-safe via to_regclass guards.
--
-- NON-EFFECTS
--   Does not create subscriptions tables · does not grant Design Pack ·
--   does not mutate fixtures · does not change ACL beyond replace body
--
-- ROLLBACK
--   Re-apply prior get_app_organization_context body from Staging backup /
--   migration that last defined context_version 3.

begin;

create or replace function public.get_app_organization_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user public.users;
  v_res jsonb;
  v_customer_id uuid;
  v_company_id uuid;
  v_org_id uuid;
  v_org public.organizations;
  v_membership public.organization_users;
  v_app_access jsonb;
  v_state text;
  v_has_app_access boolean := false;
  v_can_self_support boolean := false;
  v_plan_name text;
  v_license_status text;
  v_app_license_status text;
  v_organization_role text;
  v_eligible_count int := 0;
  v_resolution_state text;
begin
  if auth.uid() is null then
    return jsonb_build_object('authenticated', false, 'state', 'unauthenticated');
  end if;

  select u.*
  into v_user
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_user.id is null then
    return jsonb_build_object(
      'authenticated', true,
      'state', 'user_not_provisioned',
      'has_customer', false,
      'has_organization_membership', false,
      'has_app_access', false,
      'eligible_organization_count', 0,
      'context_version', 3
    );
  end if;

  v_res := public._app_resolve_customer_tenant_for_auth();
  v_resolution_state := v_res->>'resolution_state';
  v_eligible_count := coalesce((v_res->>'eligible_organization_count')::int, 0);
  v_customer_id := nullif(v_res->>'customer_id', '')::uuid;
  v_company_id := nullif(v_res->>'company_id', '')::uuid;
  v_org_id := nullif(v_res->>'organization_id', '')::uuid;

  if v_resolution_state = 'selection_required' then
    v_state := 'selection_required';
  elsif v_resolution_state = 'membership_missing' then
    v_state := 'membership_missing';
  else
    v_state := 'ready';
  end if;

  if v_org_id is not null then
    select * into v_org from public.organizations where id = v_org_id;
    v_membership := public._mta_membership_active(v_org_id, v_user.id);
  end if;

  if v_customer_id is not null then
    -- Relation-safe plan name (Staging may lack subscriptions tables).
    if to_regclass('public.subscriptions') is not null
       and to_regclass('public.organization_subscriptions') is not null then
      execute $q$
        select coalesce(
          s.plan_name,
          initcap(replace(coalesce(os.plan_key, s.plan_key, s.plan_type, 'business'), '_', ' '))
        )
        from public.customers c
        left join public.subscriptions s on s.customer_id = c.id
        left join public.organization_subscriptions os on os.organization_id = c.id
        where c.id = $1
        limit 1
      $q$
      into v_plan_name
      using v_customer_id;
    elsif to_regclass('public.subscriptions') is not null then
      execute $q$
        select coalesce(
          s.plan_name,
          initcap(replace(coalesce(s.plan_key, s.plan_type, 'business'), '_', ' '))
        )
        from public.customers c
        left join public.subscriptions s on s.customer_id = c.id
        where c.id = $1
        limit 1
      $q$
      into v_plan_name
      using v_customer_id;
    elsif to_regclass('public.organization_subscriptions') is not null then
      execute $q$
        select initcap(replace(coalesce(os.plan_key, 'business'), '_', ' '))
        from public.organization_subscriptions os
        where os.organization_id = $1
        limit 1
      $q$
      into v_plan_name
      using v_customer_id;
    else
      v_plan_name := 'Business';
    end if;

    if to_regclass('public.organization_app_license_state') is not null then
      execute $q$
        select als.app_license_status
        from public.organization_app_license_state als
        where als.organization_id = $1
        limit 1
      $q$
      into v_app_license_status
      using v_customer_id;
    end if;

    begin
      v_license_status := public.resolve_license_service_status(v_customer_id);
    exception when others then
      v_license_status := null;
    end;
  end if;

  if v_state = 'ready' then
    begin
      v_app_access := public._apsf260_require_app_access();
      v_has_app_access := true;
    exception
      when others then
        v_app_access := jsonb_build_object('error', sqlerrm);
        if sqlerrm ilike '%active subscription required%' then
          v_state := 'subscription_inactive';
        else
          v_state := 'access_denied';
        end if;
    end;
  end if;

  v_organization_role := coalesce(
    nullif(v_res->>'organization_role', ''),
    v_app_access->>'organization_role',
    public._apsf260_map_org_role(v_user.role)
  );

  if v_state = 'ready' and v_membership.id is null then
    v_state := 'membership_missing';
  elsif v_state = 'ready' and not v_has_app_access then
    v_state := 'access_denied';
  end if;

  if v_has_app_access and v_membership.id is not null and v_org_id is not null then
    select exists (
      select 1
      from public.organization_role_permissions rp
      where rp.organization_id = v_org_id
        and rp.role = v_membership.role
        and rp.permission_key = 'self_support.view'
    ) into v_can_self_support;
  end if;

  return jsonb_build_object(
    'authenticated', true,
    'state', v_state,
    'user_role', v_user.role,
    'organization_role', v_organization_role,
    'company_id', v_company_id,
    'customer_id', v_customer_id,
    'organization_id', v_org_id,
    'workspace_name', v_org.name,
    'licensed_to', v_org.name,
    'plan_name', v_plan_name,
    'license_status', coalesce(v_app_license_status, v_license_status, 'active'),
    'has_customer', v_customer_id is not null,
    'has_organization_membership', v_membership.id is not null,
    'has_app_access', v_has_app_access,
    'can_access_self_support', v_can_self_support,
    'eligible_organization_count', v_eligible_count,
    'context_version', 3
  );
end;
$$;

grant execute on function public.get_app_organization_context() to authenticated;

commit;
