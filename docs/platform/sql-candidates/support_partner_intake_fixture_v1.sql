-- PREPARED ONLY — not authorized by the V11 Staging SQL YES.
-- Token: YES_STAGING_PARTNER_SUPPORT_INTAKE_FIXTURE
-- env: staging auedugihkduoaikfusqe
-- path: growth_partner (csp_partner_profiles). Merchant Sales Partner is a different contract.
-- Actor: existing synthetic auth user 16649acd-2e18-49b8-965d-1cb10c54f6a3 (@example.com).
-- No auth.users insert. No platform_admins change. No new profile row
-- (unique auth_user_id; current status is terminated, which intake rejects).
-- Bounded effect: that one row, status terminated → active, only when the display name
-- is already marked synthetic.
-- Cleanup, separate and not included as a second statement here:
--   set status back to terminated for the same auth_user_id and synthetic display name.
--   Remove only tickets titled v11_e2e partner* created by the later retest.

begin;

update public.csp_partner_profiles
set status = 'active',
    updated_at = timezone('utc', now())
where auth_user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  and status = 'terminated'
  and display_name ~* '(staging|e2e|fixture|example|synthetic)';

select 'PREPARED_ONLY_support_partner_intake_fixture_v1' as draft_marker;

commit;
