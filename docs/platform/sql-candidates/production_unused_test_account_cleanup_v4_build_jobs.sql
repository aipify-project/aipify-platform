-- Production cleanup V4: build leaf-first delete jobs after unused ID expansion.
-- Not applied. Requires owner YES.

do $jobs$
begin
  if to_regclass('public.aipify_unused_cleanup_v4_meta') is null then
    raise exception 'GUARD FAIL: cleanup V4 prepare has not been applied';
  end if;

  if not exists (select 1 from public.aipify_unused_cleanup_v4_meta where scoped_seeded) then
    raise exception 'GUARD FAIL: unused ID seed has not completed';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v4_fks where expanded = false) then
    raise exception 'GUARD FAIL: unused ID expansion is incomplete';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v4_meta where jobs_built) then
    raise exception 'GUARD FAIL: cleanup V4 jobs already built';
  end if;

  insert into public.aipify_unused_cleanup_v4_jobs (schema_name, table_name, match_kind, match_column)
  select distinct schema_name, table_name, 'row_id', 'id'
  from public.aipify_unused_cleanup_v4_ids
  where not (
    (schema_name = 'public' and table_name in ('customers', 'organizations', 'companies', 'users'))
    or (schema_name = 'auth' and table_name = 'users')
  );

  insert into public.aipify_unused_cleanup_v4_jobs (schema_name, table_name, match_kind, match_column)
  select c.table_schema, c.table_name, 'scope', c.column_name
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema and t.table_name = c.table_name
  where t.table_type = 'BASE TABLE'
    and c.table_schema in ('public', 'auth')
    and c.column_name in ('tenant_id', 'customer_id', 'organization_id', 'company_id', 'user_id', 'auth_user_id')
    and not exists (
      select 1 from information_schema.columns idc
      where idc.table_schema = c.table_schema
        and idc.table_name = c.table_name
        and idc.column_name = 'id'
    )
    and not (c.table_schema = 'public' and c.table_name in ('customers', 'organizations', 'companies', 'users'))
    and not (c.table_schema = 'auth' and c.table_name = 'users')
    and c.table_name not like 'aipify_unused_cleanup_v4_%'
  on conflict do nothing;

  insert into public.aipify_unused_cleanup_v4_jobs (schema_name, table_name, match_kind, match_column)
  select distinct f.child_schema, f.child_table, 'parent_fk', f.child_column || '>' || f.parent_schema || '.' || f.parent_table
  from public.aipify_unused_cleanup_v4_fks f
  where not exists (
    select 1 from information_schema.columns idc
    where idc.table_schema = f.child_schema
      and idc.table_name = f.child_table
      and idc.column_name = 'id'
  )
    and exists (
      select 1 from public.aipify_unused_cleanup_v4_ids i
      where i.schema_name = f.parent_schema
        and i.table_name = f.parent_table
    )
    and f.child_table not like 'aipify_unused_cleanup_v4_%'
  on conflict do nothing;

  update public.aipify_unused_cleanup_v4_meta set jobs_built = true;
end;
$jobs$;

select
  (select jobs_built from public.aipify_unused_cleanup_v4_meta) as jobs_built,
  (select count(*) from public.aipify_unused_cleanup_v4_jobs) as job_count;
