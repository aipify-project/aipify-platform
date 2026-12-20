-- Production cleanup V5: build exact primary-key delete jobs after a true fixed point.
-- Parent customer, organization, company, user, and auth rows are deleted in finalize.
-- Not applied. Requires owner YES.

do $jobs$
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null then
    raise exception 'GUARD FAIL: cleanup V5 prepare has not been applied';
  end if;

  if not exists (
    select 1 from public.aipify_unused_cleanup_v5_meta
    where scoped_seeded and refs_seeded and fixed_point
  ) then
    raise exception 'GUARD FAIL: unused ID expansion has not reached a fixed point';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v5_fks where expanded = false)
     or exists (select 1 from public.aipify_unused_cleanup_v5_scope_cols where seeded = false)
     or exists (select 1 from public.aipify_unused_cleanup_v5_ref_cols where seeded = false) then
    raise exception 'GUARD FAIL: unused ID expansion is incomplete';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v5_meta where jobs_built) then
    raise exception 'GUARD FAIL: cleanup V5 jobs already built';
  end if;

  if not exists (select 1 from public.aipify_unused_cleanup_v5_meta where manifest_frozen and auth_locked) then
    raise exception 'GUARD FAIL: leftover manifest is not frozen or leftover Auth lock is missing';
  end if;

  if (select count(*) from public.aipify_unused_cleanup_v5_ids) <> 48 then
    raise exception 'GUARD FAIL: unused ID count changed after freeze';
  end if;

  if exists (
    select 1 from public.aipify_unused_cleanup_v5_ids
    where schema_name = 'public'
      and table_name = 'customers'
      and row_id in (
        select id::text from public.customers
        where customer_number in ('AIP-000001','AIP-000002','AIP-000003')
      )
  ) then
    raise exception 'GUARD FAIL: preserved customer entered unused ID set';
  end if;

  if exists (
    select 1 from public.aipify_unused_cleanup_v5_ids
    where schema_name = 'auth'
      and table_name = 'users'
      and row_id in (
        select auth_user_id::text from public.platform_admins
        union
        select auth_user_id::text from public.csp_partner_profiles
      )
  ) then
    raise exception 'GUARD FAIL: preserved admin or seller identity entered unused ID set';
  end if;

  if exists (
    select 1 from public.aipify_unused_cleanup_v5_ids
    where schema_name = 'public' and table_name in ('invoices', 'subscriptions')
  ) then
    raise exception 'GUARD FAIL: financial rows entered unused ID set';
  end if;

  if exists (
    select 1 from public.aipify_unused_cleanup_v5_ids
    where schema_name = 'public'
      and table_name in (
        'admin_commercial_product_entitlements',
        'admin_commercial_site_entitlements',
        'csp_partner_profiles',
        'csp_academy_attempts'
      )
  ) then
    raise exception 'GUARD FAIL: entitlement, seller, or certification rows entered unused ID set';
  end if;

  insert into public.aipify_unused_cleanup_v5_jobs (schema_name, table_name)
  select distinct schema_name, table_name
  from public.aipify_unused_cleanup_v5_ids
  where not (
    (schema_name = 'public' and table_name in ('customers', 'organizations', 'companies', 'users'))
    or (schema_name = 'auth' and table_name = 'users')
  );

  update public.aipify_unused_cleanup_v5_meta set jobs_built = true;
end;
$jobs$;

select
  (select jobs_built from public.aipify_unused_cleanup_v5_meta) as jobs_built,
  (select count(*) from public.aipify_unused_cleanup_v5_jobs) as job_count,
  (select count(*) from public.aipify_unused_cleanup_v5_ids) as unused_id_count;
