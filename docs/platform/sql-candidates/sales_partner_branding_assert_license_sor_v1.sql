-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_AGENT4_V20_BRANDING_ASSERT_LICENSE_SOR
-- Environment: Production qbcqoixhrvhnuwphefvw (Staging optional mirror after Production proof)
--
-- PURPOSE
-- Align _sp_branding_assert_write_actor with the authoritative commercial entitlement SoR:
--   sales_partner_programs + sales_partner_program_licenses (tenant_commercial)
-- Remove the redundant is_tenant_module_enabled('sales_partner_commercial') sole gate.
-- tenant_modules alone must NEVER grant branding write.
--
-- SECURITY (unchanged / strengthened)
-- - auth.uid() required
-- - active owner/admin on organization
-- - CSP plane denied for CSP partner profiles
-- - Active paid/grace tenant_commercial license required
-- - Does NOT broaden grants; does NOT insert licenses; does NOT seed modules
--
-- PREFLIGHT
-- - writes_enabled=true already LIVE (do not flip)
-- - APP SALES_PARTNER_BRANDING_WRITES_ACTIVATED=true already LIVE
-- - Paid starter license may exist without tenant_modules row (known V19 inconsistency)
--
-- ROLLBACK
-- Re-apply prior assert body that checked is_tenant_module_enabled (emergency YES only).
-- Prefer fixing fulfillment projection over rollback when possible.
--
-- Blast radius: branding upsert only. Reads unchanged. CSP unaffected. Lifetime unaffected.

create or replace function public._sp_branding_assert_write_actor(p_organization_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  if auth.uid() is null or p_organization_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select u.id into v_user_id
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_user_id is null or not exists (
    select 1
    from public.organization_users ou
    where ou.organization_id = p_organization_id
      and ou.user_id = v_user_id
      and ou.status = 'active'
      and ou.role in ('owner', 'admin')
  ) then
    raise exception 'Owner or admin role required' using errcode = '42501';
  end if;

  -- CSP Growth Partners must not write tenant commercial branding.
  if to_regclass('public.csp_partner_profiles') is not null and exists (
    select 1
    from public.csp_partner_profiles c
    where c.auth_user_id = auth.uid()
  ) then
    raise exception 'csp_plane_denied' using errcode = '42501';
  end if;

  -- Authoritative SoR: commercial program + operational license.
  -- Explicitly do NOT grant from tenant_modules alone.
  if to_regclass('public.sales_partner_programs') is null
     or to_regclass('public.sales_partner_program_licenses') is null then
    raise exception 'tenant_commercial license inactive' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.sales_partner_programs p
    join public.sales_partner_program_licenses l on l.id = p.license_id
    where p.owner_tenant_id = p_organization_id
      and p.kind = 'tenant_commercial'
      and p.active is true
      and l.status in ('active', 'grace_period')
      and (l.expires_at is null or l.expires_at > now())
  ) then
    raise exception 'tenant_commercial license inactive' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public._sp_branding_assert_write_actor(uuid)
  from public, anon, authenticated;

comment on function public._sp_branding_assert_write_actor(uuid) is
  'Branding write actor: owner/admin + CSP deny + active tenant_commercial license SoR. Module alone insufficient.';

select 'PREPARED_ONLY_sales_partner_branding_assert_license_sor_v1' as candidate_status;
