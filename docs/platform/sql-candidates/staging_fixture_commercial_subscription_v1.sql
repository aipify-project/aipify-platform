-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_EXACT_OWNER_YES
-- Token: YES_STAGING_FIXTURE_COMMERCIAL_SUBSCRIPTION_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw · Production customer data ·
--            subscription-check bypass · hardcoded APP access · identity repair
-- Purpose: Provision a valid Staging subscription for the existing fixture
--          customer through the canonical Core licensing RPC
--          set_platform_portal_customer_commercial_plan.
-- Preserves the existing owner, products, commission rates, and published terms.
-- Agent 1 owns the canonical Platform commercial assignment path.
-- This pack is the protected Staging fallback when Platform UI assignment
--          is not completed first.

do $$
declare
  v_owner uuid := '16649acd-2e18-49b8-965d-1cb10c54f6a3';
  v_customer uuid := '063c4962-5c3e-4137-88c4-cc304004a436';
  v_company uuid := 'a69a32dc-012d-40c4-a7b3-c9d42e890f1f';
  v_super uuid;
  v_plan uuid;
  v_unrelated_before integer;
  v_products_before integer;
  v_terms_before integer;
  v_result jsonb;
begin
  if not exists (select 1 from auth.users where id = v_owner) then
    raise exception 'STAGING_FIXTURE_OWNER_MISSING' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.organization_users
     where user_id = v_owner
       and organization_id = v_customer
       and role = 'owner'
       and status = 'active'
  ) then
    raise exception 'STAGING_FIXTURE_OWNER_MEMBERSHIP_MISSING' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
      from public.customers cu
      join public.companies co on co.id = cu.company_id
      join public.organizations o on o.id = cu.id
     where cu.id = v_customer
       and cu.company_id = v_company
       and coalesce(co.is_platform, false) = false
  ) then
    raise exception 'STAGING_FIXTURE_CUSTOMER_LINK_MISSING' using errcode = 'P0001';
  end if;

  select count(*) into v_products_before
    from public.sales_partner_merchant_products
   where owner_tenant_id = v_customer
     and publication_status = 'published';
  if v_products_before <> 2 then
    raise exception 'STAGING_FIXTURE_PRODUCTS_CHANGED' using errcode = 'P0001';
  end if;

  select current_published_version_number into v_terms_before
    from public.sales_partner_seller_commission_terms_documents
   where organization_id = v_customer
   limit 1;
  if coalesce(v_terms_before, 0) <> 1 then
    raise exception 'STAGING_FIXTURE_TERMS_CHANGED' using errcode = 'P0001';
  end if;

  select count(*) into v_unrelated_before
    from public.subscriptions
   where customer_id <> v_customer;
  if v_unrelated_before <> 1 then
    raise exception 'STAGING_UNRELATED_SUBSCRIPTION_COUNT_CHANGED' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.subscriptions
     where customer_id = v_customer
       and lower(coalesce(status, '')) in ('active', 'trialing', 'past_due')
  ) then
    raise exception 'STAGING_FIXTURE_SUBSCRIPTION_ALREADY_ACTIVE' using errcode = 'P0001';
  end if;

  select p.id into v_plan
    from public.plans p
   where p.plan_key = 'business'
     and p.is_active = true
     and lower(p.billing_cycle) = 'monthly'
   limit 1;
  if v_plan is null then
    raise exception 'STAGING_BUSINESS_MONTHLY_PLAN_MISSING' using errcode = 'P0001';
  end if;

  select u.id into v_super
    from public.users u
    join public.platform_admins pa on pa.auth_user_id = u.id
   where pa.role = 'super_admin'
     and coalesce(pa.status, 'active') = 'active'
   order by u.id
   limit 1;
  if v_super is null then
    raise exception 'STAGING_SUPER_ADMIN_MISSING' using errcode = 'P0001';
  end if;

  perform set_config('request.jwt.claim.sub', v_super::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_super::text, 'role', 'authenticated')::text,
    true
  );

  v_result := public.set_platform_portal_customer_commercial_plan(
    v_customer,
    v_plan,
    'recurring',
    'now',
    null,
    'Staging fixture commercial subscription for commission-terms journey',
    'staging-fixture-commercial-subscription-v1',
    'business'
  );

  if coalesce(v_result->'subscription'->>'status', '') <> 'active' then
    raise exception 'STAGING_FIXTURE_SUBSCRIPTION_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  if public.resolve_license_service_status(v_customer) not in ('active', 'grace_period') then
    raise exception 'STAGING_FIXTURE_LICENSE_NOT_OPERATIONAL' using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.sales_partner_merchant_products
     where owner_tenant_id = v_customer
       and publication_status = 'published'
  ) <> v_products_before then
    raise exception 'STAGING_FIXTURE_PRODUCTS_MUTATED' using errcode = 'P0001';
  end if;

  if (
    select current_published_version_number
      from public.sales_partner_seller_commission_terms_documents
     where organization_id = v_customer
     limit 1
  ) is distinct from v_terms_before then
    raise exception 'STAGING_FIXTURE_TERMS_MUTATED' using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.subscriptions
     where customer_id <> v_customer
  ) <> v_unrelated_before then
    raise exception 'STAGING_UNRELATED_SUBSCRIPTION_MUTATED' using errcode = 'P0001';
  end if;
end;
$$;
