-- READ ONLY verify — YES_STAGING_FIXTURE_COMMERCIAL_SUBSCRIPTION_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Does not mutate subscriptions, products, terms, users, or licenses.

select jsonb_build_object(
  'fixture_owner_present', exists(
    select 1 from auth.users where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'fixture_membership_owner_active', (
    select ou.role = 'owner' and ou.status = 'active'
      from public.organization_users ou
     where ou.user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
       and ou.organization_id = '063c4962-5c3e-4137-88c4-cc304004a436'
  ),
  'fixture_customer_company_link', (
    select cu.company_id = 'a69a32dc-012d-40c4-a7b3-c9d42e890f1f'
      from public.customers cu
     where cu.id = '063c4962-5c3e-4137-88c4-cc304004a436'
  ),
  'org_row', exists(
    select 1 from public.organizations
     where id = '063c4962-5c3e-4137-88c4-cc304004a436'
  ),
  'assign_rpc', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = 'set_platform_portal_customer_commercial_plan'
  ),
  'fixture_subscriptions', (
    select count(*) from public.subscriptions
     where customer_id = '063c4962-5c3e-4137-88c4-cc304004a436'
  ),
  'unrelated_subscriptions', (
    select count(*) from public.subscriptions
     where customer_id <> '063c4962-5c3e-4137-88c4-cc304004a436'
  ),
  'fixture_license_status', public.resolve_license_service_status(
    '063c4962-5c3e-4137-88c4-cc304004a436'
  ),
  'published_products', (
    select count(*) from public.sales_partner_merchant_products
     where owner_tenant_id = '063c4962-5c3e-4137-88c4-cc304004a436'
       and publication_status = 'published'
  ),
  'terms_published_version', (
    select current_published_version_number
      from public.sales_partner_seller_commission_terms_documents
     where organization_id = '063c4962-5c3e-4137-88c4-cc304004a436'
     limit 1
  ),
  'business_monthly_plan', exists(
    select 1 from public.plans
     where plan_key = 'business'
       and is_active = true
       and lower(billing_cycle) = 'monthly'
  )
) as staging_fixture_commercial_subscription_verify;
