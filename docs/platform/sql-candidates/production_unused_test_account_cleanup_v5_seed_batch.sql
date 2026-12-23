-- Production cleanup V5: seed unused IDs from a small batch of scope columns.
-- Each call touches at most 15 tables so the lock table is not exhausted.
-- Repeat until scoped_seeded = true.
-- Not applied. Requires owner YES.

do $seed$
declare
  r record;
  v_pk text;
  v_pred text;
  v_done int := 0;
  v_parent text;
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null then
    raise exception 'GUARD FAIL: cleanup V5 prepare has not been applied';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  for r in
    select *
    from public.aipify_unused_cleanup_v5_scope_cols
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

    if r.column_name in ('tenant_id', 'customer_id', 'organization_id') then
      v_pred := format('%I::text in (select customer_id::text from public.aipify_unused_cleanup_v5_targets)', r.column_name);
    elsif r.column_name = 'company_id' then
      v_pred := format('%I::text in (select company_id::text from public.aipify_unused_cleanup_v5_companies)', r.column_name);
    elsif r.column_name = 'auth_user_id' then
      v_pred := format('%I::text in (select auth_user_id::text from public.aipify_unused_cleanup_v5_auth)', r.column_name);
    elsif r.column_name = 'user_id' then
      select pn.nspname || '.' || p.relname into v_parent
      from pg_constraint con
      join pg_class c on c.oid = con.conrelid
      join pg_namespace n on n.oid = c.relnamespace
      join pg_class p on p.oid = con.confrelid
      join pg_namespace pn on pn.oid = p.relnamespace
      join pg_attribute att on att.attrelid = c.oid and att.attnum = con.conkey[1]
      where con.contype = 'f'
        and n.nspname = r.schema_name
        and c.relname = r.table_name
        and att.attname = 'user_id'
        and array_length(con.conkey, 1) = 1
      limit 1;

      if r.schema_name = 'auth' or v_parent = 'auth.users' then
        v_pred := format('%I::text in (select auth_user_id::text from public.aipify_unused_cleanup_v5_auth)', r.column_name);
      else
        v_pred := format('%I::text in (select user_id::text from public.aipify_unused_cleanup_v5_users)', r.column_name);
      end if;
    else
      raise exception 'GUARD FAIL: unknown scope column';
    end if;

    execute format(
      'insert into public.aipify_unused_cleanup_v5_ids (schema_name, table_name, pk_columns, row_id)
       select %L, %L, array[%L], %I::text
       from %I.%I
       where %s
       on conflict do nothing',
      r.schema_name, r.table_name, v_pk, v_pk, r.schema_name, r.table_name, v_pred
    );

    update public.aipify_unused_cleanup_v5_scope_cols
    set seeded = true
    where id = r.id;

    v_done := v_done + 1;
  end loop;

  if not exists (select 1 from public.aipify_unused_cleanup_v5_scope_cols where seeded = false) then
    update public.aipify_unused_cleanup_v5_meta
    set scoped_seeded = true,
        last_id_count = (select count(*) from public.aipify_unused_cleanup_v5_ids);
  end if;
end;
$seed$;

select
  (select scoped_seeded from public.aipify_unused_cleanup_v5_meta) as scoped_seeded,
  (select count(*) from public.aipify_unused_cleanup_v5_scope_cols where seeded = false) as remaining_scope_cols,
  (select count(*) from public.aipify_unused_cleanup_v5_ids) as unused_id_count;
