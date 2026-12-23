-- Production cleanup V4: expand unused child IDs from a small FK batch.
-- Handles composite foreign keys, non-ID parent columns, and public-to-auth references.
-- After a complete pass, a zero-add pass is required before fixed_point = true.
-- Repeat until remaining_to_expand = 0 and fixed_point = true.
-- Not applied. Requires owner YES.

do $expand$
declare
  r record;
  v_join text;
  v_pk text;
  v_i int;
  v_done int := 0;
  v_count int;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_meta') is null then
    raise exception 'GUARD FAIL: cleanup V4 prepare has not been applied';
  end if;

  if not exists (select 1 from public.aipify_unused_cleanup_v4_meta where scoped_seeded) then
    raise exception 'GUARD FAIL: unused ID seed has not completed';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  for r in
    select *
    from public.aipify_unused_cleanup_v4_fks
    where expanded = false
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
      'insert into public.aipify_unused_cleanup_v4_ids (schema_name, table_name, pk_columns, row_id)
       select %L, %L, array[%L], c.%I::text
       from %I.%I c
       join %I.%I p on %s
       join public.aipify_unused_cleanup_v4_ids i
         on i.schema_name = %L
        and i.table_name = %L
        and i.row_id = p.%I::text
       on conflict do nothing',
      r.child_schema,
      r.child_table,
      v_pk,
      v_pk,
      r.child_schema,
      r.child_table,
      r.parent_schema,
      r.parent_table,
      v_join,
      r.parent_schema,
      r.parent_table,
      (
        select case
          when exists (
            select 1 from pg_constraint con
            join pg_class c on c.oid = con.conrelid
            join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = r.parent_schema
              and c.relname = r.parent_table
              and con.contype = 'p'
              and array_length(con.conkey, 1) = 1
          ) then (
            select att.attname
            from pg_constraint con
            join pg_class c on c.oid = con.conrelid
            join pg_namespace n on n.oid = c.relnamespace
            join pg_attribute att on att.attrelid = c.oid and att.attnum = con.conkey[1]
            where n.nspname = r.parent_schema
              and c.relname = r.parent_table
              and con.contype = 'p'
          )
          else 'id'
        end
      )
    );

    update public.aipify_unused_cleanup_v4_fks
    set expanded = true
    where id = r.id;

    v_done := v_done + 1;
  end loop;

  if v_done = 0 then
    select count(*) into v_count from public.aipify_unused_cleanup_v4_ids;
    if v_count > (select last_id_count from public.aipify_unused_cleanup_v4_meta) then
      update public.aipify_unused_cleanup_v4_fks set expanded = false;
      update public.aipify_unused_cleanup_v4_ref_cols set seeded = false;
      update public.aipify_unused_cleanup_v4_meta
      set last_id_count = v_count,
          expand_pass = expand_pass + 1,
          refs_seeded = false,
          fixed_point = false;
    else
      update public.aipify_unused_cleanup_v4_meta
      set expand_pass = expand_pass + 1,
          fixed_point = refs_seeded;
    end if;
  end if;
end;
$expand$;

select
  (select scoped_seeded from public.aipify_unused_cleanup_v4_meta) as scoped_seeded,
  (select refs_seeded from public.aipify_unused_cleanup_v4_meta) as refs_seeded,
  (select fixed_point from public.aipify_unused_cleanup_v4_meta) as fixed_point,
  (select expand_pass from public.aipify_unused_cleanup_v4_meta) as expand_pass,
  (select count(*) from public.aipify_unused_cleanup_v4_fks where expanded = false) as remaining_to_expand,
  (select count(*) from public.aipify_unused_cleanup_v4_ids) as unused_id_count;
