-- V25 Domain License pool purchased-slot reconcile (APPROVAL REQUIRED — not applied)
-- Target Production Core: qbcqoixhrvhnuwphefvw only (verify project before any apply)
-- Staging: auedugihkduoaikfusqe — do not apply Production SQL to Staging without separate token
--
-- Evidence (anonymous Production read, Agent 2 V25 — do not hardcode in APP):
--   organization_domain_license_pool for observed org: included_licenses=1, purchased_licenses=2 → total 3
--   organization_domains: synthetic *.aipify.app primary + 1 active customer host + 1 removed
--   customer_domains: 2 active hosts
--   domain_license audits: primary create + two domain_license_purchased events (2026-07, 2026-10)
--   subscriptions.max_domains lifetime ceiling observed as 10 (plan ceiling ≠ purchased pool slots)
--
-- Owner expectation if commercial rights are two licensed domains: total 2 / used 2 / free 0
-- That requires purchased_licenses = 1 (included 1 + purchased 1), NOT code hardcoding.
--
-- THIS FILE IS A TEMPLATE. Replace :organization_id with the verified organization UUID
-- after owner confirms commercial rights. Never run against an unverified org.
-- Agent 1 owns paid fulfillment; this is a controlled administrative reconcile only.
-- No charge / fictitious invoice. Preserve existing paid and lifetime licenses.

-- PREFLIGHT (read-only — run first, paste results to owner)
-- select organization_id, included_licenses, purchased_licenses,
--        included_licenses + purchased_licenses as total
-- from public.organization_domain_license_pool
-- where organization_id = :organization_id;
--
-- select id, domain, domain_status, is_primary, verification_status
-- from public.organization_domains
-- where organization_id = :organization_id
-- order by created_at;
--
-- select count(*) filter (where domain_status in ('pending','active')) as occupying
-- from public.organization_domains
-- where organization_id = :organization_id
--   and coalesce(lower(domain), '') not like '%.aipify.app';

begin;

update public.organization_domain_license_pool
set purchased_licenses = 1,
    updated_at = now()
where organization_id = :organization_id
  and included_licenses = 1
  and purchased_licenses = 2;

-- Expected after: included=1, purchased=1, total=2
-- APP capacity (with synthetic excluded): used = max(org occupying, customer_domains used)
-- For the observed pilot shape that yields 2/2/0.

commit;

-- ROLLBACK: restore purchased_licenses = 2 for the same organization_id if owner rejects.
