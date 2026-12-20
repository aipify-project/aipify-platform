-- Production cleanup V4 prepare. Leftover-priority scope.
-- Removes the leftover Bedriftsystem identity and cancelled AIP-000048 so
-- registration can proceed without waiting on unrelated Academy/P0 fixtures.
-- Does not delete AIP-000043..047 or the Academy issuer/seller customers.
-- Not applied. Requires owner YES.

do $prepare$
declare
  v_keep uuid;
  v_internal uuid;
  v_email_matches int;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_targets') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_companies') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_users') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_auth') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_ids') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_fks') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_scope_cols') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_ref_cols') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_jobs') is not null
     or to_regclass('public.aipify_unused_cleanup_v4_meta') is not null then
    raise exception 'GUARD FAIL: cleanup V4 state tables already exist';
  end if;

  select id into v_keep from public.customers where customer_number = 'AIP-000001' limit 1;
  if v_keep is null then
    raise exception 'GUARD FAIL: preserved paying customer missing';
  end if;

  select id into v_internal from public.customers where customer_number = 'AIP-000003' limit 1;
  if v_internal is null then
    raise exception 'GUARD FAIL: internal website verification customer missing';
  end if;

  if not exists (select 1 from public.customers where customer_number = 'AIP-000002') then
    raise exception 'GUARD FAIL: preserved platform customer missing';
  end if;

  if not exists (
    select 1
    from public.customers c
    join public.organizations o on o.id = c.id
    where c.customer_number = 'AIP-000048'
      and c.id = '23406714-a07e-46df-a465-7e62c4134bfc'
      and c.company_id = '91c82947-3e29-4bd1-b9fb-78203e9eab9e'
      and c.status = 'cancelled'
      and o.slug = 'my-company'
  ) then
    raise exception 'GUARD FAIL: leftover cancelled customer AIP-000048 missing or changed';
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
    select 1 from public.users
    where id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797'
      and auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
      and company_id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321'
  ) then
    raise exception 'GUARD FAIL: leftover company user missing or changed';
  end if;

  if not exists (
    select 1 from public.growth_partner_app_profiles
    where id = '3c167b59-06ac-4435-87f9-91aa9db78903'
      and auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
      and organization_id = '23406714-a07e-46df-a465-7e62c4134bfc'
  ) then
    raise exception 'GUARD FAIL: leftover growth-partner profile missing or changed';
  end if;

  select count(*) into v_email_matches
  from public.customers c
  join auth.users a on a.email = c.email
  where a.id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae';
  if v_email_matches <> 1
     or not exists (
       select 1
       from public.customers c
       join auth.users a on a.email = c.email
       where a.id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
         and c.id = '23406714-a07e-46df-a465-7e62c4134bfc'
     ) then
    raise exception 'GUARD FAIL: leftover email is not exclusive to AIP-000048';
  end if;

  if exists (
    select 1 from public.csp_partner_profiles
    where auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover identity now holds a seller profile';
  end if;

  if exists (
    select 1 from public.platform_admins
    where auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover identity is a platform admin';
  end if;

  if exists (
    select 1 from public.customers
    where company_id in (
      '91c82947-3e29-4bd1-b9fb-78203e9eab9e',
      '77bdb851-a213-4b4a-9426-9fdfbe8c1321'
    )
      and customer_number in ('AIP-000001','AIP-000002','AIP-000003')
  ) then
    raise exception 'GUARD FAIL: leftover company is shared with a preserved customer';
  end if;

  if exists (select 1 from public.invoices where customer_id = '23406714-a07e-46df-a465-7e62c4134bfc')
     or exists (select 1 from public.subscriptions where customer_id = '23406714-a07e-46df-a465-7e62c4134bfc')
     or exists (select 1 from public.customer_domains where customer_id = '23406714-a07e-46df-a465-7e62c4134bfc') then
    raise exception 'GUARD FAIL: leftover customer has invoice, subscription, or domain rows';
  end if;

  if exists (
    select 1 from public.admin_commercial_product_entitlements
    where organization_id = '23406714-a07e-46df-a465-7e62c4134bfc'
  ) or exists (
    select 1 from public.admin_commercial_site_entitlements
    where organization_id = '23406714-a07e-46df-a465-7e62c4134bfc'
  ) then
    raise exception 'GUARD FAIL: leftover customer has commercial entitlements';
  end if;

  if exists (
    select 1 from public.trust_audit_events
    where tenant_id in (
      select id from public.customers
      where customer_number in ('AIP-000001','AIP-000002','AIP-000003')
    )
      and tenant_id = '23406714-a07e-46df-a465-7e62c4134bfc'
  ) then
    raise exception 'GUARD FAIL: preserved customer audit rows are in leftover set';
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

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  create table public.aipify_unused_cleanup_v4_targets (
    customer_id uuid primary key,
    company_id uuid,
    customer_number text not null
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
    pk_columns text[] not null,
    row_id text not null,
    primary key (schema_name, table_name, row_id)
  );

  create table public.aipify_unused_cleanup_v4_fks (
    id bigserial primary key,
    child_schema text not null,
    child_table text not null,
    child_columns text[] not null,
    parent_schema text not null,
    parent_table text not null,
    parent_columns text[] not null,
    expanded boolean not null default false
  );

  create table public.aipify_unused_cleanup_v4_scope_cols (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    column_name text not null,
    seeded boolean not null default false
  );

  create table public.aipify_unused_cleanup_v4_ref_cols (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    column_name text not null,
    seeded boolean not null default false
  );

  create table public.aipify_unused_cleanup_v4_jobs (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    cleaned boolean not null default false,
    unique (schema_name, table_name)
  );

  create table public.aipify_unused_cleanup_v4_meta (
    scoped_seeded boolean not null default false,
    refs_seeded boolean not null default false,
    fixed_point boolean not null default false,
    jobs_built boolean not null default false,
    last_id_count int not null default 0,
    expand_pass int not null default 0
  );

  revoke all on table public.aipify_unused_cleanup_v4_targets from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_companies from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_users from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_auth from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_ids from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_fks from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_scope_cols from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_ref_cols from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_jobs from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v4_meta from public, anon, authenticated;

  insert into public.aipify_unused_cleanup_v4_targets (customer_id, company_id, customer_number)
  values ('23406714-a07e-46df-a465-7e62c4134bfc', '91c82947-3e29-4bd1-b9fb-78203e9eab9e', 'AIP-000048');

  insert into public.aipify_unused_cleanup_v4_companies (company_id)
  values
    ('91c82947-3e29-4bd1-b9fb-78203e9eab9e'),
    ('77bdb851-a213-4b4a-9426-9fdfbe8c1321');

  insert into public.aipify_unused_cleanup_v4_users (user_id, auth_user_id)
  values ('b08f60f9-320b-42e3-aecc-42fc24a2c797', 'f010df47-705d-4fd8-84b7-8e4d91f33dae');

  insert into public.aipify_unused_cleanup_v4_auth (auth_user_id)
  values ('f010df47-705d-4fd8-84b7-8e4d91f33dae');

  insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, pk_columns, row_id)
  values
    ('public', 'customers', array['id'], '23406714-a07e-46df-a465-7e62c4134bfc'),
    ('public', 'organizations', array['id'], '23406714-a07e-46df-a465-7e62c4134bfc'),
    ('public', 'companies', array['id'], '91c82947-3e29-4bd1-b9fb-78203e9eab9e'),
    ('public', 'companies', array['id'], '77bdb851-a213-4b4a-9426-9fdfbe8c1321'),
    ('public', 'users', array['id'], 'b08f60f9-320b-42e3-aecc-42fc24a2c797'),
    ('auth', 'users', array['id'], 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
    ('public', 'growth_partner_app_profiles', array['id'], '3c167b59-06ac-4435-87f9-91aa9db78903');

  insert into public.aipify_unused_cleanup_v4_fks (
    child_schema, child_table, child_columns, parent_schema, parent_table, parent_columns
  )
  select
    cn.nspname,
    child.relname,
    array(
      select att.attname
      from unnest(con.conkey) with ordinality as x(attnum, ord)
      join pg_attribute att on att.attrelid = child.oid and att.attnum = x.attnum
      order by x.ord
    ),
    pn.nspname,
    parent.relname,
    array(
      select att.attname
      from unnest(con.confkey) with ordinality as x(attnum, ord)
      join pg_attribute att on att.attrelid = parent.oid and att.attnum = x.attnum
      order by x.ord
    )
  from pg_constraint con
  join pg_class child on child.oid = con.conrelid
  join pg_namespace cn on cn.oid = child.relnamespace
  join pg_class parent on parent.oid = con.confrelid
  join pg_namespace pn on pn.oid = parent.relnamespace
  where con.contype = 'f'
    and cn.nspname in ('public', 'auth')
    and pn.nspname in ('public', 'auth')
    and child.relkind = 'r'
    and parent.relkind = 'r'
    and child.relname not like 'aipify_unused_cleanup_v4_%';

  insert into public.aipify_unused_cleanup_v4_scope_cols (schema_name, table_name, column_name)
  select c.table_schema, c.table_name, c.column_name
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema and t.table_name = c.table_name
  where t.table_type = 'BASE TABLE'
    and c.table_schema in ('public', 'auth')
    and c.column_name in ('tenant_id', 'customer_id', 'organization_id', 'company_id', 'user_id', 'auth_user_id')
    and not (c.table_schema = 'public' and c.table_name in ('customers', 'organizations', 'companies', 'users'))
    and not (c.table_schema = 'auth' and c.table_name = 'users')
    and c.table_name not like 'aipify_unused_cleanup_v4_%';

  insert into public.aipify_unused_cleanup_v4_ref_cols (schema_name, table_name, column_name)
  select c.table_schema, c.table_name, c.column_name
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema and t.table_name = c.table_name
  where t.table_type = 'BASE TABLE'
    and c.table_schema in ('public', 'auth')
    and c.column_name in (
      'actor_id', 'profile_id', 'actor_auth_user_id', 'created_by', 'updated_by',
      'owner_user_id', 'owner_id', 'owner_auth_user_id', 'learner_auth_user_id',
      'created_by_auth_user_id', 'updated_by_auth_user_id', 'applicant_auth_user_id',
      'customer_org_id', 'issuer_organization_id', 'owner_organization_id',
      'owner_tenant_id', 'referred_tenant_id', 'referrer_tenant_id', 'partner_id'
    )
    and c.table_name not like 'aipify_unused_cleanup_v4_%';

  insert into public.aipify_unused_cleanup_v4_meta default values;
end;
$prepare$;

select
  (select count(*) from public.aipify_unused_cleanup_v4_targets) as target_count,
  (select count(*) from public.aipify_unused_cleanup_v4_companies) as company_count,
  (select count(*) from public.aipify_unused_cleanup_v4_users) as user_count,
  (select count(*) from public.aipify_unused_cleanup_v4_auth) as auth_count,
  (select count(*) from public.aipify_unused_cleanup_v4_ids) as seed_id_count,
  (select count(*) from public.aipify_unused_cleanup_v4_fks) as fk_count,
  (select count(*) from public.aipify_unused_cleanup_v4_fks where array_length(child_columns, 1) > 1) as composite_fk_count,
  (select count(*) from public.aipify_unused_cleanup_v4_scope_cols) as scope_col_count,
  (select count(*) from public.aipify_unused_cleanup_v4_ref_cols) as ref_col_count;
