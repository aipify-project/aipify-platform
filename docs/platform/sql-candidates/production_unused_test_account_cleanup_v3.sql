-- Production cleanup of owner-approved unused fake/test accounts.
-- Permanent delete, not a [removed] rename.
-- Preserves paying customer AIP-000001, platform companies, website staging AIP-000003,
-- work/admin identities, invoices/history of preserved customers, and seller auth
-- identities that still hold a CSP partner profile.
-- Does not delete by email domain. Named leftover identity is matched by verified auth id.
-- V2 keeps suspended seller relations that currently own Academy fixture memberships.
-- V3 is required because unused fixture AIP-000045 now has immutable trust audit rows.
-- V3 deletes only those unused fixture audit rows, then re-enables the immutable trigger
-- before customer deletion. Preserved customer audit history is not deleted.
-- Not applied. Requires owner YES.

do $cleanup$
declare
  v_keep uuid;
  v_staging uuid;
  v_n int := 0;
  r record;
  v_auth uuid;
begin
  select id into v_keep from public.customers where customer_number = 'AIP-000001' limit 1;
  if v_keep is null then
    raise exception 'GUARD FAIL: preserved paying customer missing';
  end if;

  select id into v_staging from public.customers where customer_number = 'AIP-000003' limit 1;
  if v_staging is null then
    raise exception 'GUARD FAIL: internal website staging row missing';
  end if;

  create temporary table _cleanup_targets on commit drop as
  select c.id as customer_id, c.company_id, c.customer_number, o.slug
  from public.customers c
  join public.organizations o on o.id = c.id
  where c.customer_number in (
    'AIP-000043','AIP-000044','AIP-000045','AIP-000046','AIP-000047','AIP-000048',
    'AIP-E2E-ACADEMY-ISSUER','AIP-E2E-ACADEMY-SELLER'
  )
     or o.slug in (
    'my-company','my-company-13','p0-intl-seller-llc-gp','p0-new-seller-as-gp',
    'p0-exist-app-14df72e0','reuse-co-as-gp','academy-issuer-catalog','academy-seller-e2e'
  );

  select count(*) into v_n from _cleanup_targets;
  if v_n <> 8 then
    raise exception 'GUARD FAIL: expected 8 customer targets, found %', v_n;
  end if;

  if exists (select 1 from _cleanup_targets where customer_id in (v_keep, v_staging)) then
    raise exception 'GUARD FAIL: preserved customer in cleanup set';
  end if;

  if exists (
    select 1 from _cleanup_targets t
    join public.companies co on co.id = t.company_id
    where coalesce(co.is_platform, false)
  ) then
    raise exception 'GUARD FAIL: platform company in cleanup set';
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
  ) or exists (
    select 1 from public.platform_customer_identity_writes x
    join _cleanup_targets t on t.customer_id = x.customer_id
  ) then
    raise exception 'GUARD FAIL: restrict or retained commercial rows exist on cleanup targets';
  end if;

  if exists (
    select 1 from public.invoices i
    join _cleanup_targets t on t.customer_id = i.customer_id
  ) then
    raise exception 'GUARD FAIL: invoice rows exist on cleanup targets';
  end if;

  if exists (
    select 1 from public.customer_domains d
    join _cleanup_targets t on t.customer_id = d.customer_id
  ) then
    raise exception 'GUARD FAIL: domain rows exist on cleanup targets';
  end if;

  if exists (
    select 1 from public.csp_partner_profiles p
    where p.auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover identity now holds a seller profile';
  end if;

  if not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    where c.relname = 'trust_audit_events'
      and t.tgname = 'trust_audit_events_immutable'
      and not t.tgisinternal
  ) then
    raise exception 'GUARD FAIL: trust audit immutable trigger missing';
  end if;

  if exists (
    select 1
    from public.trust_audit_events e
    join public.customers c on c.id = e.tenant_id
    where c.customer_number in ('AIP-000001','AIP-000002','AIP-000003')
      and e.tenant_id in (select customer_id from _cleanup_targets)
  ) then
    raise exception 'GUARD FAIL: preserved customer audit rows are in cleanup set';
  end if;

  create temporary table _cleanup_auth on commit drop as
  select distinct u.auth_user_id
  from public.users u
  join _cleanup_targets t on t.company_id = u.company_id
  where u.auth_user_id is not null
  union
  select distinct u.auth_user_id
  from public.organization_users ou
  join public.users u on u.id = ou.user_id
  join _cleanup_targets t on t.customer_id = ou.organization_id
  where u.auth_user_id is not null
  union
  select 'f010df47-705d-4fd8-84b7-8e4d91f33dae'::uuid;

  -- Never touch auth users that still belong to a preserved company/customer.
  delete from _cleanup_auth a
  where exists (
    select 1
    from public.users u
    join public.companies co on co.id = u.company_id
    where u.auth_user_id = a.auth_user_id
      and (
        coalesce(co.is_platform, false)
        or exists (
          select 1 from public.customers c
          where c.company_id = co.id
            and c.id not in (select customer_id from _cleanup_targets)
        )
      )
  );

  -- Preserve seller relations. Academy fixture owners currently share two
  -- suspended partner auth identities; those identities must survive cleanup.
  delete from _cleanup_auth a
  where exists (
    select 1 from public.csp_partner_profiles p
    where p.auth_user_id = a.auth_user_id
  );

  delete from public.growth_partner_training_progress tp
  using public.growth_partner_app_profiles g, _cleanup_targets t
  where tp.profile_id = g.id and g.organization_id = t.customer_id;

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

  delete from public.organization_users ou
  using _cleanup_targets t
  where ou.organization_id = t.customer_id;

  delete from public.aipify_tenant_profiles p
  using _cleanup_targets t
  where p.tenant_id = t.customer_id;

  delete from public.subscriptions s
  using _cleanup_targets t
  where s.customer_id = t.customer_id;

  -- Unused fixture lifecycle checks left immutable trust audit rows on one target.
  -- Delete only those unused fixture audit rows, then restore the immutable trigger
  -- before customer deletion. Preserved customer audit history is not touched.
  begin
    alter table public.trust_audit_events disable trigger trust_audit_events_immutable;
    delete from public.trust_audit_events e
    using _cleanup_targets t
    where e.tenant_id = t.customer_id
      and t.customer_id not in (
        select id from public.customers
        where customer_number in ('AIP-000001','AIP-000002','AIP-000003')
      );
    alter table public.trust_audit_events enable trigger trust_audit_events_immutable;
  exception
    when others then
      alter table public.trust_audit_events enable trigger trust_audit_events_immutable;
      raise;
  end;

  if exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    where c.relname = 'trust_audit_events'
      and t.tgname = 'trust_audit_events_immutable'
      and t.tgenabled = 'D'
  ) then
    raise exception 'GUARD FAIL: trust audit immutable trigger was not re-enabled';
  end if;

  for r in select * from _cleanup_targets loop
    if r.company_id is not null then
      delete from public.users
      where company_id = r.company_id
        and not exists (
          select 1 from public.csp_partner_profiles p
          where p.auth_user_id = public.users.auth_user_id
        );
    end if;
    delete from public.organizations where id = r.customer_id;
    delete from public.customers where id = r.customer_id;
    if r.company_id is not null then
      delete from public.companies
      where id = r.company_id
        and coalesce(is_platform, false) = false
        and not exists (select 1 from public.customers c2 where c2.company_id = r.company_id)
        and not exists (select 1 from public.users u2 where u2.company_id = r.company_id);
    end if;
  end loop;

  -- Academy owners currently sit on leftover companies with no customer row.
  -- Keep those users when the auth identity still holds a seller profile.
  delete from public.users
  where company_id in (
    select id from public.companies
    where slug in ('my-company-15', 'my-company-16')
      and coalesce(is_platform, false) = false
  )
    and not exists (
      select 1 from public.organization_users ou where ou.user_id = public.users.id
    )
    and not exists (
      select 1 from public.csp_partner_profiles p
      where p.auth_user_id = public.users.auth_user_id
    );

  delete from public.companies
  where slug in ('my-company-15', 'my-company-16')
    and coalesce(is_platform, false) = false
    and not exists (select 1 from public.customers c where c.company_id = public.companies.id)
    and not exists (select 1 from public.users u where u.company_id = public.companies.id);

  -- Named leftover identity: leftover company with no customer row.
  delete from public.users
  where auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
    and company_id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321';

  delete from public.companies
  where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321'
    and slug = 'my-company-14'
    and coalesce(is_platform, false) = false
    and not exists (select 1 from public.customers c where c.company_id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321')
    and not exists (select 1 from public.users u where u.company_id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321');

  for v_auth in select auth_user_id from _cleanup_auth loop
    if not exists (select 1 from public.users u where u.auth_user_id = v_auth)
       and not exists (
         select 1 from public.platform_admins pa where pa.auth_user_id = v_auth
       )
       and not exists (
         select 1 from public.csp_partner_profiles p where p.auth_user_id = v_auth
       ) then
      delete from auth.users where id = v_auth;
    end if;
  end loop;
end;
$cleanup$;
