-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_V6_OWNER_QA_PENDING_SELLER_APP_PRODUCT_STORE_SUPPORT_KNOWLEDGE_GLC_FINAL
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production only after Staging PASS
-- Purpose: Support list/create/get/reply uses a support-specific access helper so pending
--          sellers and ordinary unpaid APP users can open their own customer-service cases.
-- Does NOT: widen _apsf260_require_app_access, create organizations, create licenses,
--           grant org-wide ticket listing, use service_role, or mutate Production applications.
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

create or replace function public._apsr271_company_for_seller_profile()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_company uuid;
begin
  if auth.uid() is null then
    return null;
  end if;

  if to_regclass('public.growth_partner_app_profiles') is null then
    return null;
  end if;

  select p.organization_id
  into v_org
  from public.growth_partner_app_profiles p
  where p.auth_user_id = auth.uid()
  limit 1;

  if v_org is null then
    return null;
  end if;

  select c.company_id
  into v_company
  from public.customers c
  join public.companies co on co.id = c.company_id
  where c.id = v_org
    and co.is_platform = false
    and lower(coalesce(c.status, 'active')) not in (
      'suspended', 'cancelled', 'canceled', 'archived', 'purged', 'deleted', 'removed'
    )
  limit 1;

  return v_company;
end;
$$;

create or replace function public._apsr271_access_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user public.users;
  v_res jsonb;
  v_company_id uuid;
  v_customer_id uuid;
  v_organization_role text;
  v_customer_status text;
  v_seller_company uuid;
  v_user_company uuid;
begin
  if auth.uid() is null then
    raise exception 'support_permission_denied';
  end if;

  select u.*
  into v_user
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_user.id is null then
    raise exception 'support_permission_denied';
  end if;

  v_res := public._app_resolve_customer_tenant_for_auth();

  if v_res->>'resolution_state' = 'selection_required' then
    raise exception 'support_organization_selection_required';
  end if;

  if v_res->>'resolution_state' = 'ready_candidate' then
    v_company_id := nullif(v_res->>'company_id', '')::uuid;
    v_customer_id := nullif(v_res->>'customer_id', '')::uuid;
    v_organization_role := coalesce(
      nullif(v_res->>'organization_role', ''),
      public._apsf260_map_org_role(v_user.role)
    );
  else
    v_seller_company := public._apsr271_company_for_seller_profile();
    v_company_id := v_seller_company;

    if v_company_id is null and v_user.company_id is not null then
      select v_user.company_id
      into v_user_company
      from public.companies co
      where co.id = v_user.company_id
        and co.is_platform = false;
      v_company_id := v_user_company;
    end if;

    if v_company_id is not null then
      select c.id
      into v_customer_id
      from public.customers c
      where c.company_id = v_company_id
      limit 1;
    end if;

    v_organization_role := public._apsf260_map_org_role(v_user.role);
  end if;

  if v_company_id is null or v_customer_id is null then
    raise exception 'support_customer_link_missing';
  end if;

  select lower(coalesce(c.status, 'active'))
    into v_customer_status
  from public.customers c
  where c.id = v_customer_id;

  if v_customer_status is null
     or v_customer_status in ('suspended', 'cancelled', 'canceled', 'archived', 'purged', 'deleted', 'removed') then
    raise exception 'support_permission_denied';
  end if;

  return jsonb_build_object(
    'organization_role', v_organization_role,
    'company_id', v_company_id,
    'license_status', 'support_access',
    'user_id', v_user.id,
    'can_manage', v_organization_role in (
      'organization_owner',
      'organization_admin',
      'organization_manager'
    )
  );
end;
$$;

revoke all on function public._apsr271_company_for_seller_profile() from public, anon, authenticated;
revoke all on function public._apsr271_access_context() from public, anon;
grant execute on function public._apsr271_access_context() to authenticated;

comment on function public._apsr271_access_context() is
  'APP support access: authenticated customer or seller relation without a paid license gate. Own tickets unless org manager. Suspended customers remain denied.';
