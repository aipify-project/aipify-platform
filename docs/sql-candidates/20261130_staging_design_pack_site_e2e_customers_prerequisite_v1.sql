-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_SITE_E2E_CUSTOMERS_PREREQUISITE_V1
-- Environment: Staging auedugihkduoaikfusqe ONLY
-- Forbidden: Production · auth.users · Stripe · email · real customers
--
-- WHY
--   Staging organizations.id REFERENCES customers(id) ON DELETE CASCADE.
--   Sealed harness
--     docs/sql-candidates/20261130_staging_design_pack_site_entitlement_e2e_harness_v1.sql
--     SHA256 fce0bed2ae678adcb22e45104c9e1eb1042f69bd7816875f95bcb0f2f9ed3f03
--   inserts organizations for fixture UUIDs but does not insert customers first.
--   Apply this BEFORE re-running the sealed harness.
--
-- FIXTURE UUIDS (exact — same as sealed harness)
--   org/customer aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101
--   foreign      aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199
--
-- NON-EFFECTS
--   Does not create installations, entitlements, auth users, or orgs
--   Does not mutate any UUID outside the two listed above

begin;

insert into public.customers (id, company_name, status, slug, country, language)
values
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101',
    'Design Pack Site E2E Synth',
    'active',
    'dp-site-e2e-synth-0101',
    'NO',
    'en'
  ),
  (
    'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0199',
    'Design Pack Site E2E Foreign',
    'active',
    'dp-site-e2e-foreign-0199',
    'NO',
    'en'
  )
on conflict (id) do nothing;

commit;

-- NEXT: re-apply sealed harness SHA fce0bed2… then run postflight grants/negatives.
-- CLEANUP (after PASS): delete customers only if no dependent rows remain for these IDs.
