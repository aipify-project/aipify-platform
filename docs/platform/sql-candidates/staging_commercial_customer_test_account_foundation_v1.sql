-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY
-- AIPIFY commercial V8: ordinary customer registration foundation for reusable Staging test account.
-- Creates Staging-compatible complete_aipify_workspace_registration + permission helpers.
-- Does NOT create auth users, passwords, or Sales Partner licenses.
-- Does NOT copy Production data.
-- No Production apply.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Permission helper expected by APP (thin Staging wrapper)
-- ---------------------------------------------------------------------------
create or replace function public.has_organization_permission(p_permission_key text)
returns boolean
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_user_id uuid;
  v_org_id uuid;
  v_role text;
  v_res jsonb;
begin
  if auth.uid() is null then
    return false;
  end if;

  select u.id into v_user_id
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;
  if v_user_id is null then
    return false;
  end if;

  v_res := public._app_resolve_customer_tenant_for_auth();
  if coalesce(v_res->>'resolution_state', '') <> 'ready_candidate' then
    return false;
  end if;

  v_org_id := nullif(v_res->>'organization_id', '')::uuid;
  if v_org_id is null then
    return false;
  end if;

  select ou.role into v_role
  from public.organization_users ou
  where ou.organization_id = v_org_id
    and ou.user_id = v_user_id
    and ou.status = 'active'
  limit 1;

  if v_role is null then
    return false;
  end if;

  -- Owner / administrator: full APP commercial test access on Staging.
  if v_role in ('owner', 'administrator') then
    return true;
  end if;

  return exists (
    select 1
    from public.organization_role_permissions rp
    where rp.organization_id = v_org_id
      and rp.role = v_role
      and rp.permission_key = p_permission_key
  );
end;
$$;

revoke all on function public.has_organization_permission(text) from public;
grant execute on function public.has_organization_permission(text) to authenticated;
grant execute on function public.has_organization_permission(text) to service_role;

-- ---------------------------------------------------------------------------
-- Seed baseline owner permissions for an organization (idempotent)
-- ---------------------------------------------------------------------------
create or replace function public._staging_seed_commercial_owner_permissions(p_org_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_keys text[] := array[
    'settings.view',
    'settings.manage',
    'self_support.view',
    'billing.view',
    'catalog.view',
    'store.view'
  ];
  v_key text;
  v_role text;
begin
  if p_org_id is null then
    return;
  end if;

  foreach v_role in array array['owner', 'administrator']
  loop
    foreach v_key in array v_keys
    loop
      insert into public.organization_role_permissions (organization_id, role, permission_key)
      select p_org_id, v_role, v_key
      where not exists (
        select 1
        from public.organization_role_permissions rp
        where rp.organization_id = p_org_id
          and rp.role = v_role
          and rp.permission_key = v_key
      );
    end loop;
  end loop;
end;
$$;

revoke all on function public._staging_seed_commercial_owner_permissions(uuid) from public;

-- ---------------------------------------------------------------------------
-- Staging-compatible workspace registration (ordinary /register path)
-- Thin schema: customers(id, company_id, full_name, phone, updated_at)
-- organizations.id MUST equal customers.id (Staging resolve contract)
-- ---------------------------------------------------------------------------
create or replace function public.complete_aipify_workspace_registration(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_auth_id uuid := auth.uid();
  v_email text;
  v_company_name text;
  v_full_name text;
  v_phone text;
  v_slug text;
  v_base text;
  v_company_id uuid;
  v_user_id uuid;
  v_customer_id uuid;
  v_org_id uuid;
  v_existing int;
begin
  if v_auth_id is null then
    raise exception 'unauthorized';
  end if;

  v_email := lower(trim(coalesce(p_payload->>'business_email', '')));
  v_company_name := trim(coalesce(p_payload->>'company_name', ''));
  v_full_name := trim(coalesce(p_payload->>'owner_full_name', ''));
  v_phone := trim(coalesce(p_payload->>'owner_phone', ''));

  if v_email = '' or position('@' in v_email) < 2 then
    raise exception 'business_email invalid';
  end if;
  if v_company_name = '' then
    raise exception 'company_name required';
  end if;
  if v_full_name = '' then
    raise exception 'owner_full_name required';
  end if;
  if coalesce((p_payload->>'terms_accepted')::boolean, false) is not true then
    raise exception 'terms_and_authority_required';
  end if;
  if coalesce((p_payload->>'authority_accepted')::boolean, false) is not true then
    raise exception 'terms_and_authority_required';
  end if;

  -- Idempotency: already provisioned for this auth user
  select u.id, u.company_id into v_user_id, v_company_id
  from public.users u
  where u.auth_user_id = v_auth_id
  limit 1;

  if v_user_id is not null then
    select count(*)::int into v_existing
    from public.organization_users ou
    where ou.user_id = v_user_id
      and ou.status = 'active';
    if v_existing > 0 then
      raise exception 'already completed';
    end if;
  end if;

  v_base := lower(regexp_replace(v_company_name, '[^a-zA-Z0-9]+', '-', 'g'));
  v_base := trim(both '-' from v_base);
  if v_base = '' then
    v_base := 'staging-customer';
  end if;
  v_slug := v_base || '-stg-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  if v_company_id is null then
    insert into public.companies (name, slug, is_platform)
    values (v_company_name, v_slug, false)
    returning id into v_company_id;
  else
    update public.companies
    set name = v_company_name,
        slug = v_slug
    where id = v_company_id;
  end if;

  if v_user_id is null then
    insert into public.users (auth_user_id, company_id, full_name, role, account_status)
    values (v_auth_id, v_company_id, v_full_name, 'owner', 'active')
    returning id into v_user_id;
  else
    update public.users
    set company_id = v_company_id,
        full_name = v_full_name,
        role = 'owner',
        account_status = coalesce(account_status, 'active')
    where id = v_user_id;
  end if;

  -- Customer id == organization id (Staging resolve contract)
  v_customer_id := gen_random_uuid();
  insert into public.customers (id, company_id, full_name, phone, updated_at)
  values (
    v_customer_id,
    v_company_id,
    v_full_name,
    nullif(v_phone, ''),
    now()
  );

  insert into public.organizations (
    id, name, slug, status, subscription_plan,
    default_language, fallback_language, timezone
  ) values (
    v_customer_id,
    v_company_name,
    v_slug,
    'trial',
    'starter',
    coalesce(nullif(p_payload->>'default_language', ''), 'en'),
    'en',
    coalesce(nullif(p_payload->>'timezone', ''), 'Europe/Oslo')
  );

  v_org_id := v_customer_id;

  insert into public.organization_users (
    organization_id, user_id, role, status, joined_at, created_at, updated_at
  ) values (
    v_org_id, v_user_id, 'owner', 'active', now(), now(), now()
  );

  insert into public.organization_user_context (user_id, organization_id)
  values (v_user_id, v_org_id)
  on conflict (user_id) do update
    set organization_id = excluded.organization_id;

  perform public._staging_seed_commercial_owner_permissions(v_org_id);

  -- Explicit: never create Sales Partner commercial license here.
  return jsonb_build_object(
    'ok', true,
    'staging', true,
    'organization_id', v_org_id,
    'customer_id', v_customer_id,
    'company_id', v_company_id,
    'user_id', v_user_id,
    'sales_partner_license_created', false
  );
end;
$$;

revoke all on function public.complete_aipify_workspace_registration(jsonb) from public;
grant execute on function public.complete_aipify_workspace_registration(jsonb) to authenticated;
grant execute on function public.complete_aipify_workspace_registration(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Read-only postflight helper (service_role / platform)
-- ---------------------------------------------------------------------------
create or replace function public.staging_commercial_test_account_postflight(p_auth_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_user public.users;
  v_org_id uuid;
  v_sp_licenses int := 0;
begin
  select * into v_user from public.users where auth_user_id = p_auth_user_id limit 1;
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'reason', 'user_not_provisioned');
  end if;

  select ou.organization_id into v_org_id
  from public.organization_users ou
  where ou.user_id = v_user.id and ou.status = 'active'
  order by ou.joined_at nulls last
  limit 1;

  select count(*)::int into v_sp_licenses
  from public.sales_partner_program_licenses spl
  where spl.owner_tenant_id = v_org_id;

  return jsonb_build_object(
    'ok', true,
    'user_id', v_user.id,
    'organization_id', v_org_id,
    'company_id', v_user.company_id,
    'sp_license_count', v_sp_licenses,
    'sp_license_absent', v_sp_licenses = 0,
    'registration_rpc_present', to_regprocedure('public.complete_aipify_workspace_registration(jsonb)') is not null,
    'tfa_rpc_present', to_regprocedure('public.get_two_factor_status(text)') is not null
  );
end;
$$;

revoke all on function public.staging_commercial_test_account_postflight(uuid) from public;
grant execute on function public.staging_commercial_test_account_postflight(uuid) to service_role;
