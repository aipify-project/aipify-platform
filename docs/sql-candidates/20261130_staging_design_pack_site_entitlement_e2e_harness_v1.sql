-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_SITE_SCOPED_E2E_HARNESS_V1
-- Environment: Staging auedugihkduoaikfusqe ONLY
-- Forbidden: Production · auth.users create · Stripe · email · real customer orgs
--
-- PURPOSE
--   Bounded synthetic fixtures for site-scoped Design Pack E2E after writer+grants applied.
--   organization_id = installations.customer_id (APP site-scope primary path).
--
-- FIXTURE UUIDS
--   org      = aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101
--   install_a= aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0102
--   install_b= aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0103
--   foreign  = aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199
--
-- Staging organizations NOT NULL: id,name,slug,status,subscription_plan,
--   default_language,fallback_language,timezone,created_at,updated_at

begin;

insert into public.organizations (
  id, name, slug, status, subscription_plan,
  default_language, fallback_language, timezone
) values
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
    'Design Pack Site E2E Synth',
    'dp-site-e2e-synth-0101',
    'active',
    'starter',
    'en',
    'en',
    'UTC'
  ),
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199',
    'Design Pack Site E2E Foreign',
    'dp-site-e2e-foreign-0199',
    'active',
    'starter',
    'en',
    'en',
    'UTC'
  )
on conflict (id) do nothing;

insert into public.installations (id, customer_id, status, site_url)
values
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0102',
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
    'active',
    'https://site-a.customer.example'
  ),
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0103',
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
    'active',
    'https://site-b.customer.example'
  )
on conflict (id) do update
set status = excluded.status,
    customer_id = excluded.customer_id,
    revoked_at = null,
    site_url = excluded.site_url;

insert into public.admin_commercial_product_entitlements (
  organization_id,
  product_key,
  license_type,
  source,
  lifetime,
  status,
  reason,
  idempotency_key,
  module_key
)
select
  'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
  'website_kompis',
  'admin_manual',
  'admin_manual',
  true,
  'active',
  'staging design pack site e2e prerequisite web',
  'dp-site-e2e-web-prereq-0101',
  'website_kompis'
where not exists (
  select 1
  from public.admin_commercial_product_entitlements e
  where e.organization_id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101'
    and e.product_key = 'website_kompis'
    and e.status = 'active'
);

commit;

-- POSTFLIGHT (platform admin JWT unless noted):
-- 1 grant install_a · 2 idempotent replay · 3 grant install_b (multi-site)
-- 4 foreign org/install mismatch → install_not_authorized_for_organization
-- 5 anon → forbidden · 6 org-level design_pack still design_pack_site_scope_required
-- 7 revoke install_a · 8 list entitledInstallIds = [install_b]
-- 9 no silent transfer on new install without new grant
-- CLEANUP: delete only fixture UUIDs above from site_entitlements, product_entitlements,
--   installations, organizations.
