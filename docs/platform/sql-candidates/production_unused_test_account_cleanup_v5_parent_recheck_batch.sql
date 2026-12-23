-- Production cleanup V5: batched leftover parent FK/non-FK recheck.
-- Uses the mapped V5 foreign-key and reference-column catalog.
-- Checks both leftover companies and leftover customer, organization, user,
-- auth, and growth-partner parent IDs. Any dependent row outside the remaining
-- approved leftover parent set stops apply. Does not expand the frozen manifest.
-- Repeat until parent_rechecked = true.
-- Not applied. Requires owner YES.

do $recheck$
declare
  r record;
  v_join text;
  v_pk text;
  v_i int;
  v_done int := 0;
  v_extra int;
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null then
    raise exception 'GUARD FAIL: cleanup V5 prepare has not been applied';
  end if;

  if not exists (
    select 1 from public.aipify_unused_cleanup_v5_meta
    where manifest_frozen and auth_locked and jobs_built
  ) then
    raise exception 'GUARD FAIL: leftover manifest is not frozen, Auth lock is missing, or jobs are not built';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v5_jobs where cleaned = false) then
    raise exception 'GUARD FAIL: unused child-row cleanup is incomplete';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  alter table public.aipify_unused_cleanup_v5_fks
    add column if not exists rechecked boolean not null default false;
  alter table public.aipify_unused_cleanup_v5_ref_cols
    add column if not exists rechecked boolean not null default false;
  alter table public.aipify_unused_cleanup_v5_meta
    add column if not exists parent_rechecked boolean not null default false;

  update public.aipify_unused_cleanup_v5_fks
  set rechecked = true
  where rechecked = false
    and not (
      (parent_schema = 'public' and parent_table in (
        'customers', 'organizations', 'companies', 'users', 'growth_partner_app_profiles'
      ))
      or (parent_schema = 'auth' and parent_table = 'users')
    );

  for r in
    select *
    from public.aipify_unused_cleanup_v5_fks
    where rechecked = false
    order by id
    limit 20
  loop
    select case
      when exists (
        select 1 from pg_constraint con
        join pg_class c on c.oid = con.conrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = r.child_schema
          and c.relname = r.child_table
          and con.contype = 'p'
          and array_length(con.conkey, 1) = 1
      ) then (
        select att.attname
        from pg_constraint con
        join pg_class c on c.oid = con.conrelid
        join pg_namespace n on n.oid = c.relnamespace
        join pg_attribute att on att.attrelid = c.oid and att.attnum = con.conkey[1]
        where n.nspname = r.child_schema
          and c.relname = r.child_table
          and con.contype = 'p'
      )
      when exists (
        select 1 from information_schema.columns
        where table_schema = r.child_schema
          and table_name = r.child_table
          and column_name = 'id'
      ) then 'id'
      else r.child_columns[1]
    end into v_pk;

    v_join := '';
    for v_i in 1..array_length(r.child_columns, 1) loop
      if v_i > 1 then
        v_join := v_join || ' and ';
      end if;
      v_join := v_join || format('c.%I::text = p.%I::text', r.child_columns[v_i], r.parent_columns[v_i]);
    end loop;

    execute format(
      'select count(*)
       from %I.%I c
       join %I.%I p on %s
       where p.id::text in (
         select row_id from public.aipify_unused_cleanup_v5_expected_ids
         where schema_name = %L and table_name = %L
       )
         and c.%I::text not in (
           select row_id from public.aipify_unused_cleanup_v5_expected_ids
           where schema_name = %L and table_name = %L
             and table_name in (''customers'', ''organizations'', ''companies'', ''users'')
         )',
      r.child_schema,
      r.child_table,
      r.parent_schema,
      r.parent_table,
      v_join,
      r.parent_schema,
      r.parent_table,
      v_pk,
      r.child_schema,
      r.child_table
    ) into v_extra;

    if v_extra <> 0 then
      raise exception 'GUARD FAIL: new leftover parent dependency before finalize: %.% -> %.%',
        r.child_schema, r.child_table, r.parent_schema, r.parent_table;
    end if;

    update public.aipify_unused_cleanup_v5_fks
    set rechecked = true
    where id = r.id;

    v_done := v_done + 1;
  end loop;

  if v_done = 0 then
    for r in
      select *
      from public.aipify_unused_cleanup_v5_ref_cols
      where rechecked = false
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
        'select count(*)
         from %I.%I t
         where t.%I::text in (
           select customer_id::text from public.aipify_unused_cleanup_v5_targets
           union
           select company_id::text from public.aipify_unused_cleanup_v5_companies
           union
           select user_id::text from public.aipify_unused_cleanup_v5_users
           union
           select auth_user_id::text from public.aipify_unused_cleanup_v5_auth
           union
           select row_id from public.aipify_unused_cleanup_v5_expected_ids
           where schema_name = ''public'' and table_name = ''growth_partner_app_profiles''
         )
           and t.%I::text not in (
             select row_id from public.aipify_unused_cleanup_v5_expected_ids
             where schema_name = %L and table_name = %L
               and table_name in (''customers'', ''organizations'', ''companies'', ''users'')
           )',
        r.schema_name, r.table_name, r.column_name, v_pk, r.schema_name, r.table_name
      ) into v_extra;

      if v_extra <> 0 then
        raise exception 'GUARD FAIL: new leftover exclusive reference before finalize: %.%.%',
          r.schema_name, r.table_name, r.column_name;
      end if;

      update public.aipify_unused_cleanup_v5_ref_cols
      set rechecked = true
      where id = r.id;
    end loop;
  end if;

  if not exists (select 1 from public.aipify_unused_cleanup_v5_fks where rechecked = false)
     and not exists (select 1 from public.aipify_unused_cleanup_v5_ref_cols where rechecked = false) then
    if exists (select 1 from public.companies where id = '77bdb851-a213-4b4a-9426-9fdfbe8c1321') is not true
       or exists (select 1 from public.companies where id = '91c82947-3e29-4bd1-b9fb-78203e9eab9e') is not true
       or exists (select 1 from public.users where id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797') is not true
       or exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') is not true
       or exists (select 1 from public.customers where id = '23406714-a07e-46df-a465-7e62c4134bfc') is not true
       or exists (select 1 from public.organizations where id = '23406714-a07e-46df-a465-7e62c4134bfc') is not true then
      raise exception 'GUARD FAIL: leftover parent row missing before finalize';
    end if;

    if exists (
      select 1 from public.growth_partner_app_profiles
      where id = '3c167b59-06ac-4435-87f9-91aa9db78903'
         or auth_user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
    ) then
      raise exception 'GUARD FAIL: leftover growth-partner profile still present before finalize';
    end if;

    if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
       or not exists (select 1 from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86')
       or not exists (select 1 from public.users where id = 'aa609aba-673d-4f2d-89b9-8ce247966019') then
      raise exception 'GUARD FAIL: excluded new identity missing during parent recheck';
    end if;

    update public.aipify_unused_cleanup_v5_meta set parent_rechecked = true;
  end if;
end;
$recheck$;

select
  (select parent_rechecked from public.aipify_unused_cleanup_v5_meta) as parent_rechecked,
  (select count(*) from public.aipify_unused_cleanup_v5_fks where rechecked = false) as remaining_parent_fks,
  (select count(*) from public.aipify_unused_cleanup_v5_ref_cols where rechecked = false) as remaining_parent_refs;
