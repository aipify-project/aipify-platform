-- Staging cleanup of unused P0/reuse seller-registration fixtures, including the unused exist-app fixture.
-- Preserves CSP fixture with membership/subscription and any remaining commercial demo fixture.
-- Not applied. Requires owner YES.

do $cleanup$
declare
  v_n int := 0;
  r record;
  v_auth uuid;
begin
  create temporary table _cleanup_targets on commit drop as
  select c.id as customer_id, c.company_id, c.customer_number, o.slug
  from public.customers c
  join public.organizations o on o.id = c.id
  where o.slug in (
    'p0-intl-seller-llc-gp',
    'p0-new-seller-as-gp',
    'reuse-co-as-gp',
    'p0-exist-app-f24e0071'
  );

  select count(*) into v_n from _cleanup_targets;
  if v_n <> 4 then
    raise exception 'GUARD FAIL: expected 4 Staging targets, found %', v_n;
  end if;

  if exists (
    select 1 from _cleanup_targets t
    join public.companies co on co.id = t.company_id
    where coalesce(co.is_platform, false)
  ) then
    raise exception 'GUARD FAIL: platform company in cleanup set';
  end if;

  if exists (
    select 1 from public.organization_users ou
    join _cleanup_targets t on t.customer_id = ou.organization_id
  ) then
    raise exception 'GUARD FAIL: membership remains on Staging targets';
  end if;

  if exists (
    select 1 from public.customer_domains d
    join _cleanup_targets t on t.customer_id = d.customer_id
  ) then
    raise exception 'GUARD FAIL: domain rows exist on Staging targets';
  end if;

  if exists (
    select 1 from public.csp_academy_courses x
    join _cleanup_targets t on t.customer_id = x.issuer_organization_id
  ) or exists (
    select 1 from public.csp_attributed_registrations x
    join _cleanup_targets t on t.customer_id = x.customer_org_id
  ) or exists (
    select 1 from public.csp_qualified_sales x
    join _cleanup_targets t on t.customer_id = x.customer_org_id
  ) or exists (
    select 1 from public.admin_commercial_product_entitlements x
    join _cleanup_targets t on t.customer_id = x.organization_id
  ) or exists (
    select 1 from public.admin_commercial_site_entitlements x
    join _cleanup_targets t on t.customer_id = x.organization_id
  ) or exists (
    select 1 from public.domain_license_fulfillment_ledger x
    join _cleanup_targets t on t.customer_id = x.organization_id
  ) then
    raise exception 'GUARD FAIL: restrict or retained commercial rows exist on Staging targets';
  end if;

  create temporary table _cleanup_auth on commit drop as
  select distinct u.auth_user_id
  from public.users u
  join _cleanup_targets t on t.company_id = u.company_id
  where u.auth_user_id is not null;

  if to_regclass('public.growth_partner_training_progress') is not null then
    delete from public.growth_partner_training_progress tp
    using public.growth_partner_app_profiles g, _cleanup_targets t
    where tp.profile_id = g.id and g.organization_id = t.customer_id;
  end if;

  delete from public.growth_partner_tracking_link_aliases a
  using public.growth_partner_app_profiles g, _cleanup_targets t
  where a.profile_id = g.id and g.organization_id = t.customer_id;

  delete from public.growth_partner_tracking_links l
  using public.growth_partner_app_profiles g, _cleanup_targets t
  where l.profile_id = g.id and g.organization_id = t.customer_id;

  delete from public.growth_partner_app_audit a
  using public.growth_partner_app_profiles g, _cleanup_targets t
  where a.profile_id = g.id and g.organization_id = t.customer_id;

  delete from public.growth_partner_app_profiles g
  using _cleanup_targets t
  where g.organization_id = t.customer_id;

  delete from public.aipify_tenant_profiles p
  using _cleanup_targets t
  where p.tenant_id = t.customer_id;

  delete from public.subscriptions s
  using _cleanup_targets t
  where s.customer_id = t.customer_id;

  for r in select * from _cleanup_targets loop
    delete from public.users where company_id = r.company_id;
    delete from public.organizations where id = r.customer_id;
    delete from public.customers where id = r.customer_id;
    delete from public.companies
    where id = r.company_id
      and coalesce(is_platform, false) = false
      and not exists (select 1 from public.customers c2 where c2.company_id = r.company_id)
      and not exists (select 1 from public.users u2 where u2.company_id = r.company_id);
  end loop;

  for v_auth in select auth_user_id from _cleanup_auth loop
    if not exists (select 1 from public.users u where u.auth_user_id = v_auth)
       and not exists (select 1 from public.platform_admins pa where pa.auth_user_id = v_auth) then
      delete from auth.users where id = v_auth;
    end if;
  end loop;
end;
$cleanup$;
