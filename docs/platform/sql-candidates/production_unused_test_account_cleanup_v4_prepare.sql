-- Production cleanup V4 prepare.
-- Same eight unused customer targets and leftover identity as V3.
-- V4 is required because unused customer delete cascades across 2487 customer
-- foreign keys while max_locks_per_transaction is 64.
-- This step records approved targets, leftover identity, and the foreign-key
-- snapshot used by later expand/delete batches.
-- Not applied. Requires owner YES.

do $prepare$
declare
  v_keep uuid;
  v_staging uuid;
  v_n int := 0;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_targets') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_companies') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_users') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_auth') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_ids') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_fks') is not null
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

  if not exists (select 1 from public.customers where customer_number = 'AIP-000002') then
    raise exception 'GUARD FAIL: preserved platform customer missing';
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
    select 1 from public.subscriptions s
    join _cleanup_targets t on t.customer_id = s.customer_id
  ) then
    raise exception 'GUARD FAIL: subscription rows exist on cleanup targets';
  end if;

  if exists (
    select 1 from public.csp_partner_profiles p
    where p.auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover identity now holds a seller profile';
  end if;

  if not exists (
    select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover auth identity missing';
  end if;

  if not exists (
    select 1 from public.companies
    where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321'
      and slug = 'my-company-14'
      and coalesce(is_platform, false) = false
  ) then
    raise exception 'GUARD FAIL: leftover company missing or changed';
  end if;

  if not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    where c.relname = 'trust_audit_events'
      and t.tgname = 'trust_audit_events_immutable'
      and not t.tgisinternal
      and t.tgenabled = 'O'
  ) then
    raise exception 'GUARD FAIL: trust audit immutable trigger missing or disabled';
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

  create table public.aipify_unused_cleanup_v4_users (
    user_id uuid primary key,
    auth_user_id uuid
  );

  create table public.aipify_unused_cleanup_v4_auth (
    auth_user_id uuid primary key
  );

  create table public.aipify_unused_cleanup_v4_ids (
    schema_name text not null,
    table_name text not null,
    row_id text not null,
    primary key (schema_name, table_name, row_id)
  );

  create table public.aipify_unused_cleanup_v4_fks (
    id bigserial primary key,
    child_schema text not null,
    child_table text not null,
    child_column text not null,
    parent_schema text not null,
    parent_table text not null,
    parent_column text not null,
    expanded boolean not null default false
  );

  create table public.aipify_unused_cleanup_v4_jobs (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    match_kind text not null,
    match_column text,
    cleaned boolean not null default false,
    unique (schema_name, table_name, match_kind, match_column)
  );

  create table public.aipify_unused_cleanup_v4_meta (
    scoped_seeded boolean not null default false,
    jobs_built boolean not null default false
  );

  revoke all on table public.aipify_unused_cleanup_v4_targets from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_companies from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_users from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_auth from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_ids from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_fks from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_jobs from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_meta from public, anon, authenticated;

  insert into public.aipify_unused_cleanup_v4_targets (customer_id, company_id, customer_number, slug)
  select customer_id, company_id, customer_number, slug from _cleanup_targets;

  insert into public.aipify_unused_cleanup_v4_companies (company_id)
  select distinct company_id
  from _cleanup_targets
  where company_id is not null
  union
  select '77bdb851-a213-4b4a-9426-9fdfbe8c1321'::uuid;

  if exists (
    select 1
    from public.aipify_unused_cleanup_v4_companies x
    join public.customers c on c.company_id = x.company_id
    where c.customer_number in ('AIP-000001','AIP-000002','AIP-000003')
  ) then
    raise exception 'GUARD FAIL: preserved company in cleanup company set';
  end if;

  insert into public.aipify_unused_cleanup_v4_users (user_id, auth_user_id)
  select u.id, u.auth_user_id
  from public.users u
  where u.company_id in (select company_id from public.aipify_unused_cleanup_v4_companies)
    and not exists (
      select 1 from public.csp_partner_profiles p where p.auth_user_id = u.auth_user_id
    )
    and not exists (
      select 1 from public.platform_admins pa where pa.auth_user_id = u.auth_user_id
    );

  insert into public.aipify_unused_cleanup_v4_auth (auth_user_id)
  select distinct auth_user_id
  from public.aipify_unused_cleanup_v4_users
  where auth_user_id is not null
  union
  select 'f010df47-705d-4fd8-84b7-8e4d91f33dae'::uuid;

  delete from public.aipify_unused_cleanup_v4_auth a
  where exists (
    select 1 from public.platform_admins pa where pa.auth_user_id = a.auth_user_id
  )
     or exists (
    select 1 from public.csp_partner_profiles p where p.auth_user_id = a.auth_user_id
  )
     or exists (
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

  insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
  select 'public', 'customers', customer_id::text from public.aipify_unused_cleanup_v4_targets
  union
  select 'public', 'organizations', customer_id::text from public.aipify_unused_cleanup_v4_targets
  union
  select 'public', 'companies', company_id::text from public.aipify_unused_cleanup_v4_companies
  union
  select 'public', 'users', user_id::text from public.aipify_unused_cleanup_v4_users
  union
  select 'auth', 'users', auth_user_id::text from public.aipify_unused_cleanup_v4_auth
  union
  select 'public', 'growth_partner_app_profiles', g.id::text
  from public.growth_partner_app_profiles g
  where g.auth_user_id in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)
     or g.organization_id in (select customer_id from public.aipify_unused_cleanup_v4_targets);

  insert into public.aipify_unused_cleanup_v4_fks (
    child_schema, child_table, child_column, parent_schema, parent_table, parent_column
  )
  select
    cn.nspname,
    child.relname,
    child_att.attname,
    pn.nspname,
    parent.relname,
    parent_att.attname
  from pg_constraint con
  join pg_class child on child.oid = con.conrelid
  join pg_namespace cn on cn.oid = child.relnamespace
  join pg_class parent on parent.oid = con.confrelid
  join pg_namespace pn on pn.oid = parent.relnamespace
  join pg_attribute child_att on child_att.attrelid = child.oid and child_att.attnum = con.conkey[1]
  join pg_attribute parent_att on parent_att.attrelid = parent.oid and parent_att.attnum = con.confkey[1]
  where con.contype = 'f'
    and cn.nspname in ('public', 'auth')
    and pn.nspname in ('public', 'auth')
    and array_length(con.conkey, 1) = 1
    and child.relkind = 'r'
    and parent.relkind = 'r';

  insert into public.aipify_unused_cleanup_v4_meta default values;
end;
$prepare$;

select
  (select count(*) from public.aipify_unused_cleanup_v4_targets) as target_count,
  (select count(*) from public.aipify_unused_cleanup_v4_companies) as company_count,
  (select count(*) from public.aipify_unused_cleanup_v4_users) as user_count,
  (select count(*) from public.aipify_unused_cleanup_v4_auth) as auth_count,
  (select count(*) from public.aipify_unused_cleanup_v4_ids) as seed_id_count,
  (select count(*) from public.aipify_unused_cleanup_v4_fks) as fk_count;
