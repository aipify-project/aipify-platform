-- CANDIDATE ONLY — do not apply without exact owner YES.
-- Item 2b: clearer dual-membership branding assert (replaces 20261130133000 semantics).
-- CSP-only → csp_plane_denied; dual membership with active commercial license → allow;
-- no commercial → tenant_commercial license inactive.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT flip branding gate. Does NOT enable recruitment writers. Does NOT email.

begin;

create or replace function public._sp_branding_assert_write_actor(p_organization_id uuid)
returns void
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid;
  v_has_commercial boolean := false;
  v_has_csp boolean := false;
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

  if to_regclass('public.sales_partner_programs') is null
     or to_regclass('public.sales_partner_program_licenses') is null then
    raise exception 'tenant_commercial license inactive' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.sales_partner_programs p
    join public.sales_partner_program_licenses l on l.id = p.license_id
    where p.owner_tenant_id = p_organization_id
      and p.kind = 'tenant_commercial'
      and p.active is true
      and l.status in ('active', 'grace_period')
      and (l.expires_at is null or l.expires_at > now())
  ) into v_has_commercial;

  if to_regclass('public.csp_partner_profiles') is not null then
    select exists (
      select 1
      from public.csp_partner_profiles c
      where c.auth_user_id = auth.uid()
    ) into v_has_csp;
  end if;

  if v_has_commercial then
    return;
  end if;

  if v_has_csp then
    raise exception 'csp_plane_denied' using errcode = '42501';
  end if;

  raise exception 'tenant_commercial license inactive' using errcode = '42501';
end;
$function$;

commit;
