-- Production cleanup V4: expand unused fixture row IDs.
-- First call seeds unused IDs from tenant/company/user/auth scope columns.
-- Later calls expand child rows that reference already collected unused parent IDs.
-- Shared catalog parents are never collected upward.
-- Repeat until remaining_to_expand = 0 and scoped_seeded = true.
-- Not applied. Requires owner YES.

do $expand$
declare
  r record;
  v_before int;
  v_after int;
  v_done int := 0;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_meta') is null then
    raise exception 'GUARD FAIL: cleanup V4 prepare has not been applied';
  end if;

  select count(*) into v_before from public.aipify_unused_cleanup_v4_ids;

  if not exists (select 1 from public.aipify_unused_cleanup_v4_meta where scoped_seeded) then
    for r in
      select c.table_schema, c.table_name, c.column_name
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name
      join information_schema.columns idc
        on idc.table_schema = c.table_schema
       and idc.table_name = c.table_name
       and idc.column_name = 'id'
      where t.table_type = 'BASE TABLE'
        and c.table_schema in ('public', 'auth')
        and c.column_name in ('tenant_id', 'customer_id', 'organization_id', 'company_id', 'user_id', 'auth_user_id')
        and not (c.table_schema = 'public' and c.table_name in ('customers', 'organizations', 'companies', 'users'))
        and not (c.table_schema = 'auth' and c.table_name = 'users')
        and c.table_name not like 'aipify_unused_cleanup_v4_%'
    loop
      if r.column_name in ('tenant_id', 'customer_id', 'organization_id') then
        execute format(
          'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
           select %L, %L, id::text from %I.%I
           where %I in (select customer_id from public.aipify_unused_cleanup_v4_targets)
           on conflict do nothing',
          r.table_schema, r.table_name, r.table_schema, r.table_name, r.column_name
        );
      elsif r.column_name = 'company_id' then
        execute format(
          'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
           select %L, %L, id::text from %I.%I
           where %I in (select company_id from public.aipify_unused_cleanup_v4_companies)
           on conflict do nothing',
          r.table_schema, r.table_name, r.table_schema, r.table_name, r.column_name
        );
      elsif r.column_name = 'user_id' and r.table_schema = 'auth' then
        execute format(
          'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
           select %L, %L, id::text from %I.%I
           where %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)
           on conflict do nothing',
          r.table_schema, r.table_name, r.table_schema, r.table_name, r.column_name
        );
      elsif r.column_name = 'user_id' then
        execute format(
          'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
           select %L, %L, id::text from %I.%I
           where %I in (select user_id from public.aipify_unused_cleanup_v4_users)
           on conflict do nothing',
          r.table_schema, r.table_name, r.table_schema, r.table_name, r.column_name
        );
      elsif r.column_name = 'auth_user_id' then
        execute format(
          'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
           select %L, %L, id::text from %I.%I
           where %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)
           on conflict do nothing',
          r.table_schema, r.table_name, r.table_schema, r.table_name, r.column_name
        );
      end if;
    end loop;

    for r in
      select child_schema, child_table, child_column
      from public.aipify_unused_cleanup_v4_fks
      where parent_schema = 'auth'
        and parent_table = 'users'
        and child_column = 'user_id'
        and child_schema = 'public'
    loop
      if exists (
        select 1 from information_schema.columns
        where table_schema = r.child_schema
          and table_name = r.child_table
          and column_name = 'id'
      ) then
        execute format(
          'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
           select %L, %L, id::text from %I.%I
           where %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)
           on conflict do nothing',
          r.child_schema, r.child_table, r.child_schema, r.child_table, r.child_column
        );
      end if;
    end loop;

    update public.aipify_unused_cleanup_v4_meta set scoped_seeded = true;
  else
    for r in
      select *
      from public.aipify_unused_cleanup_v4_fks
      where expanded = false
      order by id
      limit 40
    loop
      if exists (
        select 1 from information_schema.columns
        where table_schema = r.child_schema
          and table_name = r.child_table
          and column_name = 'id'
      ) then
        if exists (
          select 1 from information_schema.columns
          where table_schema = r.parent_schema
            and table_name = r.parent_table
            and column_name = 'id'
        ) then
          execute format(
            'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
             select %L, %L, c.id::text
             from %I.%I c
             join %I.%I p on c.%I = p.%I
             where p.id::text in (
               select row_id from public.aipify_unused_cleanup_v4_ids
               where schema_name = %L and table_name = %L
             )
             on conflict do nothing',
            r.child_schema,
            r.child_table,
            r.child_schema,
            r.child_table,
            r.parent_schema,
            r.parent_table,
            r.child_column,
            r.parent_column,
            r.parent_schema,
            r.parent_table
          );
        else
          execute format(
            'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, row_id)
             select %L, %L, c.id::text
             from %I.%I c
             where c.%I::text in (
               select row_id from public.aipify_unused_cleanup_v4_ids
               where schema_name = %L and table_name = %L
             )
             on conflict do nothing',
            r.child_schema,
            r.child_table,
            r.child_schema,
            r.child_table,
            r.child_column,
            r.parent_schema,
            r.parent_table
          );
        end if;
      end if;

      update public.aipify_unused_cleanup_v4_fks
      set expanded = true
      where id = r.id;

      v_done := v_done + 1;
    end loop;

    -- A child expansion can discover new parents' children on a later pass.
    if v_done = 0 then
      null;
    end if;
  end if;

  select count(*) into v_after from public.aipify_unused_cleanup_v4_ids;

  if v_after > v_before
     and not exists (select 1 from public.aipify_unused_cleanup_v4_fks where expanded = false) then
    update public.aipify_unused_cleanup_v4_fks set expanded = false;
  end if;
end;
$expand$;

select
  (select scoped_seeded from public.aipify_unused_cleanup_v4_meta) as scoped_seeded,
  (select count(*) from public.aipify_unused_cleanup_v4_fks where expanded = false) as remaining_to_expand,
  (select count(*) from public.aipify_unused_cleanup_v4_ids) as unused_id_count;
