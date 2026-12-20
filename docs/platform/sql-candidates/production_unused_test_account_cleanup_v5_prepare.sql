-- Production cleanup V5 prepare. Leftover-priority scope from the stopped V4 pre-state.
-- Does not drop or reuse stale V4 ID/job state. Creates separate V5 state tables.
-- Excludes the later auth identity and company my-company-17.
-- Not applied. Requires owner YES.

do $prepare$
declare
  v_keep uuid;
  v_internal uuid;
  v_email_matches int;
begin
  if to_regclass('public.aipify_unused_cleanup_v5_targets') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_companies') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_users') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_auth') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_ids') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_expected_ids') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_fks') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_scope_cols') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_ref_cols') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_jobs') is not null
     or to_regclass('public.aipify_unused_cleanup_v5_meta') is not null then
    raise exception 'GUARD FAIL: cleanup V5 state tables already exist';
  end if;

  if to_regclass('public.aipify_unused_cleanup_v4_meta') is null
     or to_regclass('public.aipify_unused_cleanup_v4_ids') is null
     or to_regclass('public.aipify_unused_cleanup_v4_jobs') is null
     or to_regclass('public.aipify_unused_cleanup_v4_fks') is null
     or to_regclass('public.aipify_unused_cleanup_v4_ref_cols') is null then
    raise exception 'GUARD FAIL: stopped V4 evidence tables are missing';
  end if;

  if not exists (
    select 1 from public.aipify_unused_cleanup_v4_meta
    where scoped_seeded
      and refs_seeded = false
      and fixed_point = false
      and jobs_built = false
      and last_id_count = 74
      and expand_pass = 3
  ) then
    raise exception 'GUARD FAIL: V4 stop-state meta does not match the preserved evidence';
  end if;

  if (select count(*) from public.aipify_unused_cleanup_v4_ids) <> 74 then
    raise exception 'GUARD FAIL: V4 unused ID count is not the stopped 74-row evidence set';
  end if;

  if (select count(*) from public.aipify_unused_cleanup_v4_jobs) <> 0 then
    raise exception 'GUARD FAIL: V4 jobs were built; stale queue must not be reused';
  end if;

  if (select count(*) from public.aipify_unused_cleanup_v4_fks where expanded = false) <> 1086 then
    raise exception 'GUARD FAIL: V4 unexpanded foreign-key count changed from stop evidence';
  end if;

  if (select count(*) from public.aipify_unused_cleanup_v4_ref_cols where seeded = false) <> 398 then
    raise exception 'GUARD FAIL: V4 reference-column stop evidence changed';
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

  if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
     or not exists (
       select 1 from public.companies
       where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86'
         and slug = 'my-company-17'
         and coalesce(is_platform, false) = false
     )
     or not exists (
       select 1 from public.users
       where id = 'aa609aba-673d-4f2d-89b9-8ce247966019'
         and auth_user_id = '3ed275a4-37e5-4d28-973f-5fe93979326e'
         and company_id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86'
     ) then
    raise exception 'GUARD FAIL: excluded new identity or my-company-17 is missing or changed';
  end if;

  if exists (
    select 1 from auth.users n
    join auth.users l on lower(n.email) = lower(l.email)
    where n.id = '3ed275a4-37e5-4d28-973f-5fe93979326e'
      and l.id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: new identity email overlaps leftover identity';
  end if;

  if exists (
    select 1 from public.users
    where id = 'aa609aba-673d-4f2d-89b9-8ce247966019'
      and (
        company_id in ('77bdb851-a213-4b4a-9426-9fdfbe8c1321', '91c82947-3e29-4bd1-b9fb-78203e9eab9e')
        or auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
      )
  ) then
    raise exception 'GUARD FAIL: new company user is related to leftover identity';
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

  create table public.aipify_unused_cleanup_v5_targets (
    customer_id uuid primary key,
    company_id uuid,
    customer_number text not null
  );

  create table public.aipify_unused_cleanup_v5_companies (
    company_id uuid primary key
  );

  create table public.aipify_unused_cleanup_v5_users (
    user_id uuid primary key,
    auth_user_id uuid
  );

  create table public.aipify_unused_cleanup_v5_auth (
    auth_user_id uuid primary key
  );

  create table public.aipify_unused_cleanup_v5_ids (
    schema_name text not null,
    table_name text not null,
    pk_columns text[] not null,
    row_id text not null,
    primary key (schema_name, table_name, row_id)
  );

  create table public.aipify_unused_cleanup_v5_expected_ids (
    schema_name text not null,
    table_name text not null,
    row_id text not null,
    primary key (schema_name, table_name, row_id)
  );

  create table public.aipify_unused_cleanup_v5_fks (
    id bigserial primary key,
    child_schema text not null,
    child_table text not null,
    child_columns text[] not null,
    parent_schema text not null,
    parent_table text not null,
    parent_columns text[] not null,
    expanded boolean not null default false
  );

  create table public.aipify_unused_cleanup_v5_scope_cols (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    column_name text not null,
    seeded boolean not null default false
  );

  create table public.aipify_unused_cleanup_v5_ref_cols (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    column_name text not null,
    seeded boolean not null default false
  );

  create table public.aipify_unused_cleanup_v5_jobs (
    id bigserial primary key,
    schema_name text not null,
    table_name text not null,
    cleaned boolean not null default false,
    unique (schema_name, table_name)
  );

  create table public.aipify_unused_cleanup_v5_meta (
    scoped_seeded boolean not null default false,
    refs_seeded boolean not null default false,
    fixed_point boolean not null default false,
    jobs_built boolean not null default false,
    manifest_frozen boolean not null default false,
    auth_locked boolean not null default false,
    leftover_banned_until_was_null boolean,
    leftover_banned_until_snapshot timestamptz,
    last_id_count int not null default 0,
    expand_pass int not null default 0
  );

  revoke all on table public.aipify_unused_cleanup_v5_targets from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_companies from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_users from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_auth from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_ids from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_expected_ids from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_fks from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_scope_cols from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_ref_cols from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_jobs from public, anon, authenticated;
  revoke all on table public.aipify_unused_cleanup_v5_meta from public, anon, authenticated;

  insert into public.aipify_unused_cleanup_v5_targets (customer_id, company_id, customer_number)
  values ('23406714-a07e-46df-a465-7e62c4134bfc', '91c82947-3e29-4bd1-b9fb-78203e9eab9e', 'AIP-000048');

  insert into public.aipify_unused_cleanup_v5_companies (company_id)
  values
    ('91c82947-3e29-4bd1-b9fb-78203e9eab9e'),
    ('77bdb851-a213-4b4a-9426-9fdfbe8c1321');

  insert into public.aipify_unused_cleanup_v5_users (user_id, auth_user_id)
  values ('b08f60f9-320b-42e3-aecc-42fc24a2c797', 'f010df47-705d-4fd8-84b7-8e4d91f33dae');

  insert into public.aipify_unused_cleanup_v5_auth (auth_user_id)
  values ('f010df47-705d-4fd8-84b7-8e4d91f33dae');

  insert into public.aipify_unused_cleanup_v5_ids (schema_name, table_name, pk_columns, row_id)
  values
    ('public', 'customers', array['id'], '23406714-a07e-46df-a465-7e62c4134bfc'),
    ('public', 'organizations', array['id'], '23406714-a07e-46df-a465-7e62c4134bfc'),
    ('public', 'companies', array['id'], '91c82947-3e29-4bd1-b9fb-78203e9eab9e'),
    ('public', 'companies', array['id'], '77bdb851-a213-4b4a-9426-9fdfbe8c1321'),
    ('public', 'users', array['id'], 'b08f60f9-320b-42e3-aecc-42fc24a2c797'),
    ('auth', 'users', array['id'], 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
    ('public', 'growth_partner_app_profiles', array['id'], '3c167b59-06ac-4435-87f9-91aa9db78903');

  insert into public.aipify_unused_cleanup_v5_expected_ids (schema_name, table_name, row_id)
  values
    ('auth', 'flow_state', '4f2a93b4-8cd8-4b37-97fd-d4623157e8ef'),
    ('auth', 'flow_state', '5b767e95-2682-48e0-844e-260c7bf831e3'),
    ('auth', 'flow_state', 'a559f7d8-f1c6-4b3e-a828-b83d3e1353c3'),
    ('auth', 'flow_state', 'c7ca08da-f018-4536-b0b7-9ecfc839d365'),
    ('auth', 'flow_state', 'e9e2e53d-c534-49f3-ac18-49bf1d9e5e8f'),
    ('auth', 'identities', '66eebe18-2ac3-4eb1-9fce-3aa49c2b2134'),
    ('auth', 'users', 'f010df47-705d-4fd8-84b7-8e4d91f33dae'),
    ('public', 'companies', '77bdb851-a213-4b4a-9426-9fdfbe8c1321'),
    ('public', 'companies', '91c82947-3e29-4bd1-b9fb-78203e9eab9e'),
    ('public', 'customers', '23406714-a07e-46df-a465-7e62c4134bfc'),
    ('public', 'growth_partner_app_audit', '8a1ea13e-f42b-4f27-8049-167ed6b1e751'),
    ('public', 'growth_partner_app_profiles', '3c167b59-06ac-4435-87f9-91aa9db78903'),
    ('public', 'growth_partner_link_audit', '395e63e4-71a8-4a95-942c-8f1c3b76a46a'),
    ('public', 'growth_partner_link_audit', '55d78acf-392c-4f6f-aaa1-5295f2efe2b5'),
    ('public', 'growth_partner_link_audit', 'bb4596d8-85ca-4031-975c-982fe8e8a4c5'),
    ('public', 'growth_partner_link_audit', 'dad1241a-ca26-49a3-b7f4-75d67dc329da'),
    ('public', 'growth_partner_tracking_links', '6bdf9855-d07b-4991-9855-914563e411a2'),
    ('public', 'growth_partner_training_progress', '1602a073-0592-4395-aae7-96a93a7235e5'),
    ('public', 'growth_partner_training_progress', '217afc2a-6ec8-42a8-a8c5-e7f4adf51dda'),
    ('public', 'growth_partner_training_progress', '295b57d2-aed1-4f99-8364-34491e54ad2f'),
    ('public', 'growth_partner_training_progress', '683a38ba-9bdb-472d-af39-154184d4a522'),
    ('public', 'growth_partner_training_progress', '8fb6d404-2ed1-4463-b957-c951900e5693'),
    ('public', 'growth_partner_training_progress', '9ca8b348-c6cf-43d6-923c-c92e4bdfe95b'),
    ('public', 'growth_partner_training_progress', 'b10dd196-33c3-44a1-8e07-d0b1c0eb42a4'),
    ('public', 'growth_partner_training_progress', 'b285471d-da1e-43e8-a61a-9c44b39e52e2'),
    ('public', 'growth_partner_training_progress', 'dddf4e7c-b5cb-4bea-b541-10b49dceeab4'),
    ('public', 'growth_partner_training_progress', 'f9afe559-7204-43a5-95ec-640ad0f9dd8c'),
    ('public', 'kompis_ai_usage_events', '14159e97-6992-43b9-89e4-14bb084b19ec'),
    ('public', 'kompis_ai_usage_events', '3e105119-d2e0-40ed-9a12-3c8ae4458977'),
    ('public', 'kompis_ai_usage_events', '69a992f4-23be-4e1a-bfcd-444372f2a489'),
    ('public', 'kompis_ai_usage_events', '7441eac7-ee7d-4a14-8690-8b7a41c8ff08'),
    ('public', 'kompis_ai_usage_events', 'd91ff3cb-2e43-49c4-a1ad-8ac37d287fff'),
    ('public', 'organization_role_permissions', 'a0e6c35e-d8f9-4436-8ce9-7ecf755e230f'),
    ('public', 'organization_role_permissions', 'b9d8d737-3fda-4c84-8961-6eb5339efd85'),
    ('public', 'organization_role_permissions', 'cca11804-0b12-42f8-9f3e-44ab632d7119'),
    ('public', 'organization_role_permissions', 'd0c57218-9fe1-4423-a951-93e850582517'),
    ('public', 'organization_role_permissions', 'e90bc53e-dad6-46b2-a1a9-cdf70b0220a8'),
    ('public', 'organization_role_permissions', 'ee722790-cb31-436f-b04b-24d36f309059'),
    ('public', 'organization_role_permissions', 'ef0b87b8-5813-4d40-823c-0ee157a79ecb'),
    ('public', 'organization_role_permissions', 'f78297e6-23c3-4b8e-80d3-6d03bbc0143e'),
    ('public', 'organization_role_permissions', 'fe778949-a66d-4c2e-8a31-067300a43bea'),
    ('public', 'organization_users', '51254aaa-de82-4cff-b574-a32cc1f0c9a5'),
    ('public', 'organizations', '23406714-a07e-46df-a465-7e62c4134bfc'),
    ('public', 'user_navigation_personalization', '35c6896c-7744-464a-9485-7b43c92a282a'),
    ('public', 'user_navigation_personalization', '4e0cc388-73c4-49cd-a38b-128b2c2fc8ff'),
    ('public', 'user_navigation_personalization', 'ec75171a-2610-48bd-ad2a-f6e80748c783'),
    ('public', 'user_navigation_personalization', 'f3d3fb6c-2717-43e2-8628-df13cfa77862'),
    ('public', 'users', 'b08f60f9-320b-42e3-aecc-42fc24a2c797');

  insert into public.aipify_unused_cleanup_v5_fks (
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
    and child.relname not like 'aipify_unused_cleanup_v4_%'
    and child.relname not like 'aipify_unused_cleanup_v5_%';

  insert into public.aipify_unused_cleanup_v5_scope_cols (schema_name, table_name, column_name)
  select c.table_schema, c.table_name, c.column_name
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema and t.table_name = c.table_name
  where t.table_type = 'BASE TABLE'
    and c.table_schema in ('public', 'auth')
    and c.column_name in ('tenant_id', 'customer_id', 'organization_id', 'company_id', 'user_id', 'auth_user_id')
    and not (c.table_schema = 'public' and c.table_name in ('customers', 'organizations', 'companies', 'users'))
    and not (c.table_schema = 'auth' and c.table_name = 'users')
    and c.table_name not like 'aipify_unused_cleanup_v4_%'
    and c.table_name not like 'aipify_unused_cleanup_v5_%';

  insert into public.aipify_unused_cleanup_v5_ref_cols (schema_name, table_name, column_name)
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
    and c.table_name not like 'aipify_unused_cleanup_v4_%'
    and c.table_name not like 'aipify_unused_cleanup_v5_%';

  insert into public.aipify_unused_cleanup_v5_meta default values;
end;
$prepare$;

select
  (select count(*) from public.aipify_unused_cleanup_v5_targets) as target_count,
  (select count(*) from public.aipify_unused_cleanup_v5_companies) as company_count,
  (select count(*) from public.aipify_unused_cleanup_v5_users) as user_count,
  (select count(*) from public.aipify_unused_cleanup_v5_auth) as auth_count,
  (select count(*) from public.aipify_unused_cleanup_v5_ids) as seed_id_count,
  (select count(*) from public.aipify_unused_cleanup_v5_expected_ids) as expected_id_count,
  (select count(*) from public.aipify_unused_cleanup_v5_fks) as fk_count,
  (select count(*) from public.aipify_unused_cleanup_v4_ids) as preserved_v4_id_count;
