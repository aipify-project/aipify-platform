-- Production cleanup V4 finalize.
-- Runs only after all snapshotted customer/organization foreign keys are dropped
-- and unused child rows are deleted. Then deletes the eight unused customers,
-- leftover company, leftover growth-partner membership, and leftover auth identity.
-- Preserves seller auth identities that still hold a CSP partner profile.
-- Foreign keys are restored by the restore batch after this step.
-- Not applied. Requires owner YES.

do $finalize$
declare
  v_auth uuid;
  r record;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_targets') is null
     or to_regclass('public.aipify_unused_cleanup_v4_fks') is null then
    raise exception 'GUARD FAIL: cleanup V4 prepare has not been applied';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v4_fks where dropped = false or child_cleaned = false) then
    raise exception 'GUARD FAIL: foreign-key drop or child cleanup is incomplete';
  end if;

  if exists (
    select 1 from public.customers
    where customer_number in ('AIP-000001','AIP-000002','AIP-000003')
      and id in (select customer_id from public.aipify_unused_cleanup_v4_targets)
  ) then
    raise exception 'GUARD FAIL: preserved customer in cleanup set';
  end if;

  create temporary table _cleanup_auth on commit drop as
  select distinct u.auth_user_id
  from public.users u
  join public.aipify_unused_cleanup_v4_targets t on t.company_id = u.company_id
  where u.auth_user_id is not null
  union
  select distinct u.auth_user_id
  from public.organization_users ou
  join public.users u on u.id = ou.user_id
  join public.aipify_unused_cleanup_v4_targets t on t.customer_id = ou.organization_id
  where u.auth_user_id is not null
  union
  select 'f010df47-705d-4fd8-84b7-8e4d91f33dae'::uuid;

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
            and c.id not in (select customer_id from public.aipify_unused_cleanup_v4_targets)
        )
      )
  );

  delete from _cleanup_auth a
  where exists (
    select 1 from public.csp_partner_profiles p
    where p.auth_user_id = a.auth_user_id
  );

  delete from public.growth_partner_training_progress tp
  using public.growth_partner_app_profiles g, public.aipify_unused_cleanup_v4_targets t
  where tp.profile_id = g.id and g.organization_id = t.customer_id;

  delete from public.growth_partner_tracking_link_aliases a
  using public.growth_partner_app_profiles g, public.aipify_unused_cleanup_v4_targets t
  where a.profile_id = g.id and g.organization_id = t.customer_id;

  delete from public.growth_partner_tracking_links l
  using public.growth_partner_app_profiles g, public.aipify_unused_cleanup_v4_targets t
  where l.profile_id = g.id and g.organization_id = t.customer_id;

  delete from public.growth_partner_app_audit a
  using public.growth_partner_app_profiles g, public.aipify_unused_cleanup_v4_targets t
  where a.profile_id = g.id and g.organization_id = t.customer_id;

  delete from public.growth_partner_app_profiles g
  using public.aipify_unused_cleanup_v4_targets t
  where g.organization_id = t.customer_id;

  delete from public.organization_users ou
  using public.aipify_unused_cleanup_v4_targets t
  where ou.organization_id = t.customer_id;

  for r in select * from public.aipify_unused_cleanup_v4_targets loop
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
$finalize$;
