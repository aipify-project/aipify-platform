-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_APPEARANCE_ORG_CONTEXT_FIXTURE_V1
-- Environment: Staging auedugihkduoaikfusqe ONLY
-- Forbidden: Production · auth.users create · password/MFA · Stripe · email · real customers
--
-- PURPOSE (data harness — NOT a schema migration reapply of S1/S2)
--   Recreate synthetic Design Pack site fixtures + APP organization_users membership
--   so upsert_website_kompis_appearance_settings_for_install can resolve
--   get_app_organization_context() for a verified existing Staging synthetic actor.
--
-- ACTOR (existing Staging synthetic — do not create auth.users)
--   auth_user_id : 629343fb-8774-4b81-a7f2-f61d97a82a8b
--   users.id     : a2222222-2222-4222-8222-222222222222
--   email        : csp-v6-n-629343fb-8774-4b81-a7f2-f61d97a82a8b@example.com
--   is_platform_admin: false
--
-- FIXTURE UUIDS (exact)
--   company  aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0100
--   org/cust aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101
--   install_a aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0102  (licensed Design Pack)
--   install_b aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0103  (unlicensed)
--   foreign  aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199
--   ou_id    aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0110
--   site_ent aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0120
--
-- ALLOWED WRITES
--   companies · customers · organizations · installations
--   admin_commercial_product_entitlements (website_kompis prereq only)
--   admin_commercial_site_entitlements (design_pack active on install_a only)
--   organization_users (actor → org 0101 owner/active)
-- FORBIDDEN WRITES
--   auth.users · platform_admins · real customer rows · Production · Stripe
--
-- POSTFLIGHT (same approval — after apply)
--   1 JWT actor → get_app_organization_context organization_id = …0101
--   2 upsert appearance draft on A vs B — isolated accent/welcome
--   3 premium theme apply gated: A entitled · B denied (APP Design Studio contract)
--   4 standard accents available both installs
--   5 cross-tenant upsert foreign org denied
--   6 revoke A site entitlement → premium locked on A; B unchanged
--   7 AUTH_UI_E2E Appearance/Design Studio/Explore when owner session available
--   8 cleanup exact fixture UUIDs below (customers last)
--
-- DEPENDS ON (already on Staging — do not reapply)
--   website_kompis_appearance_per_site_v1 (+ grants)
--   admin_provision_design_pack_site_entitlement_v1 (+ grants)
--
-- ROLLBACK / CLEANUP ORDER
--   site_entitlements → product_entitlements → appearance_*_by_install
--   → organization_users → installations → organizations → customers → companies

begin;

-- 0) Preconditions: actor exists; fixture UUIDs absent or identical synth labels
do $$
begin
  if not exists (
    select 1 from public.users u
    where u.id = 'a2222222-2222-4222-8222-222222222222'
      and u.auth_user_id = '629343fb-8774-4b81-a7f2-f61d97a82a8b'
  ) then
    raise exception 'appearance_org_context_actor_missing';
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
    raise exception 'appearance_org_context_uuid_collision';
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
  'staging appearance org-context kompis web prereq',
  'dp-appear-ctx-web-prereq-0101',
  'website_kompis'
where not exists (
  select 1
  from public.admin_commercial_product_entitlements e
  where e.organization_id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101'
    and e.product_key = 'website_kompis'
    and e.status = 'active'
);

-- Licensed install A only (B remains locked)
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
  'staging appearance org-context license install A',
  'dp-appear-ctx-grant-a-v1',
  jsonb_build_object(
    'fixture', 'appearance_org_context_v1',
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

-- APPLY via execute_sql / one-shot data apply — do NOT record as schema migration if
-- owner prefers disposable harness; if apply_migration used, name must be unique once.
-- CLEANUP after PASS: delete only exact fixture UUIDs listed in header.
