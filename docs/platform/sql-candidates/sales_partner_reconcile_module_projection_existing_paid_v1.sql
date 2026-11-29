-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_AGENT1_V19_RECONCILE_MODULE_PROJECTION_EXISTING_PAID
-- Environment: Production Core qbcqoixhrvhnuwphefvw
-- Prerequisites: YES_AGENT1_V19_ACTIVATE_MODULE_PROJECTION applied (helper function exists)
--
-- PURPOSE
-- One-shot reconcile: for every tenant with an operational tenant_commercial license+program
-- missing sales_partner_commercial tenant_modules row, materialize the projection.
-- Does NOT create licenses, programs, payments, or free grants.
-- Does NOT hardcode a single org — applies to all qualifying tenants (includes known paid org).
--
-- DRY-RUN (run first, paste count into YES reply):
--   select p.owner_tenant_id, l.id as license_id, l.license_level_key, l.status
--   from public.sales_partner_programs p
--   join public.sales_partner_program_licenses l on l.id = p.license_id
--   where p.kind = 'tenant_commercial'
--     and p.program_key = 'tenant_sales_partner_program'
--     and p.active is true
--     and l.status in ('active', 'grace_period')
--     and (l.expires_at is null or l.expires_at > now())
--     and not exists (
--       select 1 from public.tenant_modules tm
--       where tm.tenant_id = p.owner_tenant_id
--         and tm.module_key = 'sales_partner_commercial'
--         and tm.licensed is true
--         and tm.enabled is true
--         and tm.status in ('enabled', 'trial', 'beta')
--     );
--
-- APPLY
select public.ensure_sales_partner_commercial_module_projection(p.owner_tenant_id) as projected
from public.sales_partner_programs p
join public.sales_partner_program_licenses l on l.id = p.license_id
where p.kind = 'tenant_commercial'
  and p.program_key = 'tenant_sales_partner_program'
  and p.active is true
  and l.status in ('active', 'grace_period')
  and (l.expires_at is null or l.expires_at > now())
  and not exists (
    select 1 from public.tenant_modules tm
    where tm.tenant_id = p.owner_tenant_id
      and tm.module_key = 'sales_partner_commercial'
      and tm.licensed is true
      and tm.enabled is true
      and tm.status in ('enabled', 'trial', 'beta')
  );

-- POSTFLIGHT
--   select count(*) from public.tenant_modules
--   where module_key = 'sales_partner_commercial' and licensed and enabled;
--
-- ROLLBACK
-- Separate YES required to disable/delete projected modules. Prefer leaving projection.

select 'PREPARED_ONLY_sales_partner_reconcile_module_projection_existing_paid_v1' as candidate_status;
