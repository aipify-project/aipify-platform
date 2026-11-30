-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_CROSS_TENANT_INSTALL_FIXTURE_V1
-- Environment: Staging auedugihkduoaikfusqe ONLY
-- Forbidden: Production · auth.users create · password/MFA · Stripe · email · real customers
--
-- PURPOSE
--   Extend appearance/theme E2E with a real foreign installation owned by a
--   separate organization so cross-tenant deny is proven against a live install
--   row (not only a missing UUID).
--
-- ACTOR (existing Staging synthetic — do not create auth.users)
--   auth_user_id : 629343fb-8774-4b81-a7f2-f61d97a82a8b
--   users.id     : a2222222-2222-4222-8222-222222222222
--   Membership: organization_users owner/active on …0101 ONLY (not …0199)
--
-- FIXTURE UUIDS (exact)
--   company       aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0100
--   org/cust A    aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101
--   install_a     aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0102  (Design Pack licensed)
--   install_b     aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0103  (unlicensed same org)
--   org/cust F    aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199  (foreign tenant)
--   install_f     aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0104  (foreign install — NEW)
--   ou_id         aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0110
--   site_ent      aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0120
--
-- POSTFLIGHT (same approval)
--   1 Actor context organization_id = …0101 (never …0199)
--   2 get/upsert/publish on install_f → install_not_authorized / unauthorized
--   3 No appearance rows created for install_f after deny
--   4 Standard/premium A/B cases retained from prior fixture YES
--   5 cleanup exact UUIDs below including install_f
--
-- DEPENDS ON (already on Staging)
--   appearance_per_site + theme_core schema + theme RPCs + site entitlement writer
--   get_app_organization_context subscriptions-safe
--
-- ROLLBACK / CLEANUP ORDER
--   site_ent → product_ent → appearance_*_by_install (0102/0103/0104)
--   → organization_users → installations (incl 0104) → organizations → customers → companies

begin;

do $$
begin
  if not exists (
    select 1 from public.users u
    where u.id = 'a2222222-2222-4222-8222-222222222222'
      and u.auth_user_id = '629343fb-8774-4b81-a7f2-f61d97a82a8b'
  ) then
    raise exception 'cross_tenant_fixture_actor_missing';
  end if;

  if exists (
    select 1 from public.customers c
    where c.id in (
      'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
      'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199'
    )
    and c.company_name not in (
      'Design Pack Site E2E Synth',
      'Design Pack Site E2E Foreign'
    )
  ) then
    raise exception 'cross_tenant_fixture_uuid_collision';
  end if;

  if exists (
    select 1 from public.installations i
    where i.id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0104'
      and i.customer_id is distinct from 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199'
  ) then
    raise exception 'cross_tenant_foreign_install_collision';
  end if;
end $$;

insert into public.companies (id, name, slug, is_platform)
values (
  'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0100',
  'Design Pack Site E2E Company',
  'dp-site-e2e-company-0100',
  false
)
on conflict (id) do nothing;

insert into public.customers (id, company_name, status, slug, country, language, company_id)
values
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
    'Design Pack Site E2E Synth',
    'active',
    'dp-site-e2e-synth-0101',
    'NO',
    'en',
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0100'
  ),
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199',
    'Design Pack Site E2E Foreign',
    'active',
    'dp-site-e2e-foreign-0199',
    'NO',
    'en',
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0100'
  )
on conflict (id) do update
set company_name = excluded.company_name,
    status = excluded.status,
    slug = excluded.slug,
    country = excluded.country,
    language = excluded.language,
    company_id = excluded.company_id;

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
  ),
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0104',
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199',
    'active',
    'https://site-foreign.customer.example'
  )
on conflict (id) do update
set status = excluded.status,
    customer_id = excluded.customer_id,
    revoked_at = null,
    site_url = excluded.site_url;

insert into public.organization_users (
  id, organization_id, user_id, role, status, joined_at
) values (
  'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0110',
  'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
  'a2222222-2222-4222-8222-222222222222',
  'owner',
  'active',
  now()
)
on conflict (organization_id, user_id) do update
set role = excluded.role,
    status = excluded.status,
    updated_at = now();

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
  'staging appearance cross-tenant kompis web prereq',
  'dp-xt-web-prereq-0101',
  'website_kompis'
where not exists (
  select 1
  from public.admin_commercial_product_entitlements e
  where e.organization_id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101'
    and e.product_key = 'website_kompis'
    and e.status = 'active'
);

insert into public.admin_commercial_site_entitlements (
  id,
  organization_id,
  installation_id,
  product_key,
  license_type,
  source,
  status,
  reason,
  idempotency_key,
  metadata
)
select
  'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0120',
  'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
  'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0102',
  'design_pack',
  'admin_manual',
  'admin_manual',
  'active',
  'staging cross-tenant license install A',
  'dp-xt-grant-a-v1',
  jsonb_build_object(
    'fixture', 'cross_tenant_install_v1',
    'site_scope', 'per_installation'
  )
where not exists (
  select 1
  from public.admin_commercial_site_entitlements e
  where e.organization_id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101'
    and e.installation_id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0102'
    and e.product_key = 'design_pack'
    and e.status = 'active'
);

commit;

-- APPLY via execute_sql one-shot after owner YES — do not invent auth.users.
-- CLEANUP: delete install_f …0104 with other exact fixture UUIDs.
