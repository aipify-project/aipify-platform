-- Production cleanup V5 finalize. Leftover-priority scope.
-- Child rows must already be gone. Parent deletes of customers, organizations,
-- companies, users, and auth.users use a session-local replica role only because
-- those parents have more foreign-key children than max_locks_per_transaction.
-- This does not change Production database settings and does not disable
-- integrity protections globally. The session is restored to origin before return.
-- Academy/P0 unused fixtures are left in place.
-- Not applied. Requires owner YES.

do $finalize$
begin
  if to_regclass('public.aipify_unused_cleanup_v5_jobs') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v5_meta where jobs_built and fixed_point) then
    raise exception 'GUARD FAIL: cleanup V5 jobs have not been built';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v5_jobs where cleaned = false) then
    raise exception 'GUARD FAIL: unused child-row cleanup is incomplete';
  end if;

  if not exists (select 1 from public.aipify_unused_cleanup_v5_meta where manifest_frozen and auth_locked) then
    raise exception 'GUARD FAIL: leftover manifest is not frozen or leftover Auth lock is missing';
  end if;

  if not exists (
    select 1 from public.aipify_unused_cleanup_v5_meta
    where parent_rechecked
  ) then
    raise exception 'GUARD FAIL: leftover parent FK/non-FK recheck is incomplete';
  end if;

  perform 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae' for update;
  if not found then
    raise exception 'GUARD FAIL: leftover auth identity missing before finalize';
  end if;
  perform 1 from public.users where id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797' for update;
  if not found then
    raise exception 'GUARD FAIL: leftover company user missing before finalize';
  end if;
  perform 1 from public.customers where id = '23406714-a07e-46df-a465-7e62c4134bfc' for update;
  if not found then
    raise exception 'GUARD FAIL: leftover cancelled customer missing before finalize';
  end if;
  perform 1 from public.organizations where id = '23406714-a07e-46df-a465-7e62c4134bfc' for update;
  if not found then
    raise exception 'GUARD FAIL: leftover organization missing before finalize';
  end if;
  perform 1 from public.companies where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321' for update;
  if not found then
    raise exception 'GUARD FAIL: leftover company my-company-14 missing before finalize';
  end if;
  perform 1 from public.companies where id = '91c82947-3e29-4bd1-b9fb-78203e9eab9e' for update;
  if not found then
    raise exception 'GUARD FAIL: leftover cancelled customer company missing before finalize';
  end if;

  if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
     or not exists (select 1 from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86')
     or not exists (select 1 from public.users where id = 'aa609aba-673d-4f2d-89b9-8ce247966019') then
    raise exception 'GUARD FAIL: excluded new identity missing before finalize';
  end if;

  if (select count(*) from auth.sessions where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0
     or (select count(*) from auth.refresh_tokens where user_id::text = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0 then
    raise exception 'GUARD FAIL: leftover session or refresh token appeared before finalize';
  end if;

  if (select count(*) from auth.flow_state where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0 then
    raise exception 'GUARD FAIL: leftover flow_state still present before finalize';
  end if;

  if exists (
    select 1 from public.customers
    where customer_number in ('AIP-000001','AIP-000002','AIP-000003')
      and id in (select customer_id from public.aipify_unused_cleanup_v5_targets)
  ) then
    raise exception 'GUARD FAIL: preserved customer in cleanup set';
  end if;

  if (select count(*) from public.invoices) < 1 then
    raise exception 'GUARD FAIL: preserved invoice history missing';
  end if;

  if exists (
    select 1 from public.trust_audit_events
    where tenant_id = '23406714-a07e-46df-a465-7e62c4134bfc'
  ) then
    raise exception 'GUARD FAIL: leftover customer still has trust audit rows';
  end if;

  begin
    set local session_replication_role = replica;

    delete from public.users
    where id in (select user_id from public.aipify_unused_cleanup_v5_users);

    delete from public.organizations
    where id in (select customer_id from public.aipify_unused_cleanup_v5_targets);

    delete from public.customers
    where id in (select customer_id from public.aipify_unused_cleanup_v5_targets);

    delete from public.companies
    where id in (select company_id from public.aipify_unused_cleanup_v5_companies)
      and coalesce(is_platform, false) = false
      and not exists (select 1 from public.customers c where c.company_id = public.companies.id)
      and not exists (select 1 from public.users u where u.company_id = public.companies.id);

    delete from auth.users
    where id in (select auth_user_id from public.aipify_unused_cleanup_v5_auth)
      and not exists (select 1 from public.users u where u.auth_user_id = auth.users.id)
      and not exists (select 1 from public.platform_admins pa where pa.auth_user_id = auth.users.id)
      and not exists (select 1 from public.csp_partner_profiles p where p.auth_user_id = auth.users.id);

    set local session_replication_role = origin;
  exception
    when others then
      set local session_replication_role = origin;
      raise;
  end;

  if exists (select 1 from public.customers where customer_number = 'AIP-000048') then
    raise exception 'GUARD FAIL: leftover cancelled customer still present';
  end if;

  if exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') then
    raise exception 'GUARD FAIL: leftover auth identity still present';
  end if;

  if exists (select 1 from public.companies where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321') then
    raise exception 'GUARD FAIL: leftover company still present';
  end if;

  if exists (select 1 from public.companies where id = '91c82947-3e29-4bd1-b9fb-78203e9eab9e') then
    raise exception 'GUARD FAIL: leftover cancelled customer company still present';
  end if;

  if exists (select 1 from public.users where id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797') then
    raise exception 'GUARD FAIL: leftover company user still present';
  end if;

  if exists (select 1 from public.organizations where id = '23406714-a07e-46df-a465-7e62c4134bfc') then
    raise exception 'GUARD FAIL: leftover organization still present';
  end if;

  if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
     or not exists (select 1 from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86' and slug = 'my-company-17')
     or not exists (select 1 from public.users where id = 'aa609aba-673d-4f2d-89b9-8ce247966019') then
    raise exception 'GUARD FAIL: excluded new identity missing after cleanup';
  end if;

  if exists (
    select 1 from public.growth_partner_app_profiles
    where auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover growth-partner profile still present';
  end if;

  if exists (
    select 1 from public.kompis_ai_usage_events
    where actor_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover Kompis usage rows still present';
  end if;

  if not exists (select 1 from public.customers where customer_number = 'AIP-000001' and status = 'active')
     or not exists (select 1 from public.customers where customer_number = 'AIP-000002' and status = 'active')
     or not exists (select 1 from public.customers where customer_number = 'AIP-000003' and status = 'active') then
    raise exception 'GUARD FAIL: preserved customer missing after cleanup';
  end if;

  if not exists (select 1 from public.customers where customer_number = 'AIP-E2E-ACADEMY-ISSUER')
     or not exists (select 1 from public.customers where customer_number = 'AIP-E2E-ACADEMY-SELLER')
     or not exists (select 1 from public.customers where customer_number = 'AIP-000043')
     or not exists (select 1 from public.customers where customer_number = 'AIP-000045') then
    raise exception 'GUARD FAIL: unrelated unused fixtures were removed by leftover-priority cleanup';
  end if;

  if (select count(*) from public.csp_partner_profiles) <> 3 then
    raise exception 'GUARD FAIL: seller relations changed during cleanup';
  end if;

  if (select count(*) from public.invoices) <> 1
     or (select count(*) from public.subscriptions) <> 2 then
    raise exception 'GUARD FAIL: preserved financial history changed during cleanup';
  end if;

  if (select count(*) from public.trust_audit_events e
      join public.customers c on c.id = e.tenant_id
      where c.customer_number = 'AIP-000001') <> 162
     or (select count(*) from public.trust_audit_events e
      join public.customers c on c.id = e.tenant_id
      where c.customer_number = 'AIP-000003') <> 3 then
    raise exception 'GUARD FAIL: preserved trust audit history changed during cleanup';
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

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;
end;
$finalize$;

select
  current_setting('session_replication_role') as session_replication_role,
  (select count(*) from public.customers) as customers,
  (select count(*) from auth.users) as auth_users,
  (select count(*) from public.csp_partner_profiles) as seller_relations,
  (select count(*) from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') as leftover_auth_remaining,
  (select count(*) from public.customers where customer_number = 'AIP-000048') as leftover_customer_remaining;
