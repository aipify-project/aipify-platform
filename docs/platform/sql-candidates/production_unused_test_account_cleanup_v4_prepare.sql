-- Production cleanup V4 prepare.
-- Same eight unused customer targets and leftover identity as V3.
-- V4 is required because unused customer delete cascades across 2487 customer
-- foreign keys while max_locks_per_transaction is 64.
-- This step records approved targets and the tenant/company columns to clean.
-- Child-row deletes run later in small replica-role batches.
-- Not applied. Requires owner YES.

do $prepare$
declare
  v_keep uuid;
  v_staging uuid;
  v_n int := 0;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_targets') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_companies') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_jobs') is not null then
    raise exception 'GUARD FAIL: cleanup V4 state tables already exist';
  end if;

  select id into v_keep from public.customers where customer_number = 'AIP-000001' limit 1;
  if v_keep is null then
    raise exception 'GUARD FAIL: preserved paying customer missing';
  end if;

  select id into v_staging from public.customers where customer_number = 'AIP-000003' limit 1;
  if v_staging is null then
    raise exception 'GUARD FAIL: internal website verification customer missing';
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

  if exists (
    select 1 from public.customers c
    where c.customer_number in ('AIP-000001','AIP-000002','AIP-000003')
      and (
        c.id in (select customer_id from _cleanup_targets)
        or c.company_id in (select company_id from _cleanup_targets where company_id is not null)
      )
  ) then
    raise exception 'GUARD FAIL: preserved customer or company in cleanup set';
  end if;

  if exists (
    select 1 from public.csp_partner_profiles p
    where p.auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover identity now holds a seller profile';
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

  create table public.aipify_unused_cleanup_v4_targets (
    customer_id uuid primary key,
    company_id uuid,
    customer_number text not null,
    slug text
  );

  create table public.aipify_unused_cleanup_v4_companies (
    company_id uuid primary key
  );

  create table public.aipify_unused_cleanup_v4_jobs (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    column_name text not null,
    id_set text not null,
    cleaned boolean not null default false,
    unique (schema_name, table_name, column_name, id_set)
  );

  revoke all on table public.aipify_unused_cleanup_v4_targets from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_companies from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_jobs from public, anon, authenticated;

  insert into public.aipify_unused_cleanup_v4_targets (customer_id, company_id, customer_number, slug)
  select customer_id, company_id, customer_number, slug from _cleanup_targets;

  insert into public.aipify_unused_cleanup_v4_companies (company_id)
  select distinct company_id
  from _cleanup_targets
  where company_id is not null
  union
  select '77bdb851-a213-4b4a-9426-9fdfbe8c1321'::uuid
  where exists (
    select 1 from public.companies
    where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321'
      and slug = 'my-company-14'
      and coalesce(is_platform, false) = false
  );

  if exists (
    select 1
    from public.aipify_unused_cleanup_v4_companies x
    join public.customers c on c.company_id = x.company_id
    where c.customer_number in ('AIP-000001','AIP-000002','AIP-000003')
  ) then
    raise exception 'GUARD FAIL: preserved company in cleanup company set';
  end if;

  insert into public.aipify_unused_cleanup_v4_jobs (schema_name, table_name, column_name, id_set)
  select 'public', c.table_name, c.column_name, 'customer'
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema
   and t.table_name = c.table_name
  where c.table_schema = 'public'
    and t.table_type = 'BASE TABLE'
    and c.column_name in ('tenant_id', 'customer_id', 'organization_id')
    and c.table_name not in (
      'customers',
      'organizations',
      'aipify_unused_cleanup_v4_targets',
      'aipify_unused_cleanup_v4_companies',
      'aipify_unused_cleanup_v4_jobs'
    );

  insert into public.aipify_unused_cleanup_v4_jobs (schema_name, table_name, column_name, id_set)
  select 'public', c.table_name, c.column_name, 'company'
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema
   and t.table_name = c.table_name
  where c.table_schema = 'public'
    and t.table_type = 'BASE TABLE'
    and c.column_name = 'company_id'
    and c.table_name not in (
      'companies',
      'customers',
      'aipify_unused_cleanup_v4_targets',
      'aipify_unused_cleanup_v4_companies',
      'aipify_unused_cleanup_v4_jobs'
    );

  insert into public.aipify_unused_cleanup_v4_jobs (schema_name, table_name, column_name, id_set)
  select distinct
    n.nspname,
    child.relname,
    att.attname,
    case when parent.relname = 'companies' then 'company' else 'customer' end
  from pg_constraint con
  join pg_class child on child.oid = con.conrelid
  join pg_namespace n on n.oid = child.relnamespace
  join pg_class parent on parent.oid = con.confrelid
  join pg_attribute att on att.attrelid = child.oid and att.attnum = con.conkey[1]
  where con.contype = 'f'
    and n.nspname = 'public'
    and parent.relname in ('customers', 'organizations', 'companies')
    and array_length(con.conkey, 1) = 1
    and child.relname not in (
      'customers',
      'organizations',
      'companies',
      'aipify_unused_cleanup_v4_targets',
      'aipify_unused_cleanup_v4_companies',
      'aipify_unused_cleanup_v4_jobs'
    )
  on conflict (schema_name, table_name, column_name, id_set) do nothing;
end;
$prepare$;

select
  (select count(*) from public.aipify_unused_cleanup_v4_targets) as target_count,
  (select count(*) from public.aipify_unused_cleanup_v4_companies) as company_count,
  (select count(*) from public.aipify_unused_cleanup_v4_jobs) as job_count;
