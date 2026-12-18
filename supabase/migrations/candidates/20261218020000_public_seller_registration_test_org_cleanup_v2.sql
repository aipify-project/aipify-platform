-- AIPIFY_AGENT_3_PUBLIC_SELLER_REGISTRATION_COMPLETE_FUNCTIONAL_CLOSURE_V2
-- Production cleanup of five owner-identified seller-registration test / mistaken orgs.
-- Preserves customer_number history (numbers are never recycled).
-- Preserves auth.users for non-example.com identities (including svein@bedriftsystem.no).
-- HARD GUARDS: refuses UnoNight AIP-000001 and any is_platform company.

do $cleanup$
declare
  v_unonight uuid;
  v_count int;
begin
  select id into v_unonight from public.customers where customer_number = 'AIP-000001' limit 1;
  if v_unonight is null then
    raise exception 'GUARD FAIL: UnoNight AIP-000001 not found — aborting cleanup';
  end if;

  create temporary table _gp_cleanup_targets on commit drop as
  select
    c.id as customer_id,
    c.company_id,
    c.customer_number,
    lower(coalesce(c.email, '')) as customer_email,
    c.company_name
  from public.customers c
  where c.customer_number in (
    'AIP-000043', 'AIP-000044', 'AIP-000046', 'AIP-000047', 'AIP-000048'
  );

  select count(*) into v_count from _gp_cleanup_targets;
  if v_count <> 5 then
    raise exception 'GUARD FAIL: expected 5 cleanup targets, found %', v_count;
  end if;

  if exists (
    select 1
    from _gp_cleanup_targets t
    join public.companies co on co.id = t.company_id
    where coalesce(co.is_platform, false) = true
  ) then
    raise exception 'GUARD FAIL: platform company in cleanup set';
  end if;

  if exists (
    select 1 from _gp_cleanup_targets where customer_number = 'AIP-000001'
  ) then
    raise exception 'GUARD FAIL: UnoNight in cleanup set';
  end if;

  -- Capture auth user ids before deleting public.users (example.com only will be removed later).
  create temporary table _gp_cleanup_auth on commit drop as
  select distinct u.auth_user_id, lower(au.email) as email
  from public.users u
  join _gp_cleanup_targets t on t.company_id = u.company_id
  join auth.users au on au.id = u.auth_user_id
  where u.auth_user_id is not null;

  -- Profile-scoped seller children
  delete from public.growth_partner_training_progress tp
  using public.growth_partner_app_profiles g, _gp_cleanup_targets t
  where tp.profile_id = g.id
    and g.organization_id = t.customer_id;

  delete from public.growth_partner_tracking_link_aliases a
  using public.growth_partner_app_profiles g, _gp_cleanup_targets t
  where a.profile_id = g.id
    and g.organization_id = t.customer_id;

  delete from public.growth_partner_tracking_links l
  using public.growth_partner_app_profiles g, _gp_cleanup_targets t
  where l.profile_id = g.id
    and g.organization_id = t.customer_id;

  delete from public.growth_partner_app_audit a
  using public.growth_partner_app_profiles g, _gp_cleanup_targets t
  where a.profile_id = g.id
    and g.organization_id = t.customer_id;

  delete from public.growth_partner_app_profiles g
  using _gp_cleanup_targets t
  where g.organization_id = t.customer_id;

  delete from public.organization_users ou
  using _gp_cleanup_targets t
  where ou.organization_id = t.customer_id;

  delete from public.aipify_tenant_profiles p
  using _gp_cleanup_targets t
  where p.tenant_id = t.customer_id;

  delete from public.users u
  using _gp_cleanup_targets t
  where u.company_id = t.company_id;

  delete from public.organizations o
  using _gp_cleanup_targets t
  where o.id = t.customer_id;

  delete from public.customers c
  using _gp_cleanup_targets t
  where c.id = t.customer_id;

  delete from public.companies co
  using _gp_cleanup_targets t
  where co.id = t.company_id
    and coalesce(co.is_platform, false) = false
    and not exists (select 1 from public.customers c2 where c2.company_id = co.id)
    and not exists (select 1 from public.users u2 where u2.company_id = co.id);

  -- Disposable test auth only (@example.com). Never delete bedriftsystem / aipify / unonight identities.
  delete from auth.users au
  using _gp_cleanup_auth a
  where au.id = a.auth_user_id
    and a.email like '%@example.com'
    and a.email not like '%@aipify.ai'
    and a.email not like '%@unonight.%'
    and a.email not like '%@bedriftsystem.%';

  raise notice 'PUBLIC_SELLER_REGISTRATION_TEST_ORG_CLEANUP_V2 complete for 5 targets; UnoNight preserved; non-example auth preserved';
end;
$cleanup$;
