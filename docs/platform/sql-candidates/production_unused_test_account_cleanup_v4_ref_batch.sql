-- Production cleanup V4: collect unused rows from non-FK identity references.
-- Matches actor/profile/owner columns only to unused customer, company, user,
-- auth, and growth-partner profile IDs. Shared catalog parents are not collected.
-- Repeat until refs_seeded = true, then re-run expand until a zero-add fixed point.
-- Not applied. Requires owner YES.

do $refs$
declare
  r record;
  v_pk text;
  v_count int;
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

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  for r in
    select *
    from public.aipify_unused_cleanup_v4_ref_cols
    where seeded = false
    order by id
    limit 15
  loop
    select case
      when exists (
        select 1 from pg_constraint con
        join pg_class c on c.oid = con.conrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = r.schema_name
          and c.relname = r.table_name
          and con.contype = 'p'
          and array_length(con.conkey, 1) = 1
      ) then (
        select att.attname
        from pg_constraint con
        join pg_class c on c.oid = con.conrelid
        join pg_namespace n on n.oid = c.relnamespace
        join pg_attribute att on att.attrelid = c.oid and att.attnum = con.conkey[1]
        where n.nspname = r.schema_name
          and c.relname = r.table_name
          and con.contype = 'p'
      )
      when exists (
        select 1 from information_schema.columns
        where table_schema = r.schema_name
          and table_name = r.table_name
          and column_name = 'id'
      ) then 'id'
      else r.column_name
    end into v_pk;

    execute format(
      'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, pk_columns, row_id)
       select %L, %L, array[%L], t.%I::text
       from %I.%I t
       where t.%I::text in (
         select customer_id::text from public.aipify_unused_cleanup_v4_targets
         union
         select company_id::text from public.aipify_unused_cleanup_v4_companies
         union
         select user_id::text from public.aipify_unused_cleanup_v4_users
         union
         select auth_user_id::text from public.aipify_unused_cleanup_v4_auth
         union
         select row_id from public.aipify_unused_cleanup_v4_ids
         where schema_name = ''public'' and table_name = ''growth_partner_app_profiles''
       )
       on conflict do nothing',
      r.schema_name, r.table_name, v_pk, v_pk, r.schema_name, r.table_name, r.column_name
    );

    update public.aipify_unused_cleanup_v4_ref_cols
    set seeded = true
    where id = r.id;
  end loop;

  if not exists (select 1 from public.aipify_unused_cleanup_v4_ref_cols where seeded = false) then
    select count(*) into v_count from public.aipify_unused_cleanup_v4_ids;
    if v_count > (select last_id_count from public.aipify_unused_cleanup_v4_meta) then
      update public.aipify_unused_cleanup_v4_fks set expanded = false;
      update public.aipify_unused_cleanup_v4_ref_cols set seeded = false;
      update public.aipify_unused_cleanup_v4_meta
      set refs_seeded = false,
          last_id_count = v_count,
          fixed_point = false;
    else
      update public.aipify_unused_cleanup_v4_meta
      set refs_seeded = true,
          fixed_point = true;
    end if;
  end if;
end;
$refs$;

select
  (select refs_seeded from public.aipify_unused_cleanup_v4_meta) as refs_seeded,
  (select fixed_point from public.aipify_unused_cleanup_v4_meta) as fixed_point,
  (select count(*) from public.aipify_unused_cleanup_v4_ref_cols where seeded = false) as remaining_ref_cols,
  (select count(*) from public.aipify_unused_cleanup_v4_ids) as unused_id_count;
