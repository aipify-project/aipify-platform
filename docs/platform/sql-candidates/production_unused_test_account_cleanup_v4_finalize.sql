-- Production cleanup V4 finalize.
-- Runs only after all queued unused child rows are deleted.
-- Uses replica role so parent deletes do not cascade across thousands of foreign keys.
-- Deletes the eight unused customers, leftover company, leftover growth-partner
-- membership, leftover company user, and leftover auth identity.
-- Preserves seller auth identities that still hold a CSP partner profile.
-- Not applied. Requires owner YES.

do $finalize$
begin
  if to_regclass('public.aipify_unused_cleanup_v4_jobs') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v4_meta where jobs_built) then
    raise exception 'GUARD FAIL: cleanup V4 jobs have not been built';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v4_jobs where cleaned = false) then
    raise exception 'GUARD FAIL: unused child-row cleanup is incomplete';
  end if;

  if exists (
    select 1 from public.customers
    where customer_number in ('AIP-000001','AIP-000002','AIP-000003')
      and id in (select customer_id from public.aipify_unused_cleanup_v4_targets)
  ) then
    raise exception 'GUARD FAIL: preserved customer in cleanup set';
  end if;

  if (select count(*) from public.invoices) < 1 then
    raise exception 'GUARD FAIL: preserved invoice history missing';
  end if;

  begin
    set local session_replication_role = replica;

    delete from public.users
    where id in (select user_id from public.aipify_unused_cleanup_v4_users);

    delete from public.organizations
    where id in (select customer_id from public.aipify_unused_cleanup_v4_targets);

    delete from public.customers
    where id in (select customer_id from public.aipify_unused_cleanup_v4_targets);

    delete from public.companies
    where id in (select company_id from public.aipify_unused_cleanup_v4_companies)
      and coalesce(is_platform, false) = false
      and not exists (select 1 from public.customers c where c.company_id = public.companies.id)
      and not exists (select 1 from public.users u where u.company_id = public.companies.id);

    delete from auth.users
    where id in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)
      and not exists (select 1 from public.users u where u.auth_user_id = auth.users.id)
      and not exists (select 1 from public.platform_admins pa where pa.auth_user_id = auth.users.id)
      and not exists (select 1 from public.csp_partner_profiles p where p.auth_user_id = auth.users.id);

    set local session_replication_role = origin;
  exception
    when others then
      set local session_replication_role = origin;
      raise;
  end;

  if exists (
    select 1 from public.customers
    where customer_number in (
      'AIP-000043','AIP-000044','AIP-000045','AIP-000046','AIP-000047','AIP-000048',
      'AIP-E2E-ACADEMY-ISSUER','AIP-E2E-ACADEMY-SELLER'
    )
  ) then
    raise exception 'GUARD FAIL: unused customer targets still present';
  end if;

  if exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') then
    raise exception 'GUARD FAIL: leftover auth identity still present';
  end if;

  if exists (select 1 from public.companies where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321') then
    raise exception 'GUARD FAIL: leftover company still present';
  end if;

  if exists (
    select 1 from public.growth_partner_app_profiles
    where auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover growth-partner profile still present';
  end if;

  if not exists (select 1 from public.customers where customer_number = 'AIP-000001' and status = 'active')
     or not exists (select 1 from public.customers where customer_number = 'AIP-000002' and status = 'active')
     or not exists (select 1 from public.customers where customer_number = 'AIP-000003' and status = 'active') then
    raise exception 'GUARD FAIL: preserved customer missing after cleanup';
  end if;

  if (select count(*) from public.csp_partner_profiles) <> 3 then
    raise exception 'GUARD FAIL: seller relations changed during cleanup';
  end if;

  if (select count(*) from public.invoices) <> 1
     or (select count(*) from public.subscriptions) <> 2 then
    raise exception 'GUARD FAIL: preserved financial history changed during cleanup';
  end if;

  if not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    where c.relname = 'trust_audit_events'
      and t.tgname = 'trust_audit_events_immutable'
      and t.tgenabled = 'O'
  ) then
    raise exception 'GUARD FAIL: trust audit immutable trigger is not enabled';
  end if;
end;
$finalize$;

select
  current_setting('session_replication_role') as session_replication_role,
  (select count(*) from public.customers) as customers,
  (select count(*) from auth.users) as auth_users,
  (select count(*) from public.csp_partner_profiles) as seller_relations;
