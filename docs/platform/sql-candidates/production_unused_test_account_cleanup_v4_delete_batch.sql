-- Production cleanup V4: delete unused fixture rows from the next eligible tables.
-- Eligible tables have no remaining uncleared child jobs, ignoring self-FKs.
-- session_replication_role is replica only for this batch, then restored.
-- Repeat until remaining_to_clean = 0.
-- Not applied. Requires owner YES.

do $clean_batch$
declare
  r record;
  v_done int := 0;
  v_parent_schema text;
  v_parent_table text;
  v_child_column text;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_jobs') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v4_meta where jobs_built) then
    raise exception 'GUARD FAIL: cleanup V4 jobs have not been built';
  end if;

  begin
    set local session_replication_role = replica;

    for r in
      select j.*
      from public.aipify_unused_cleanup_v4_jobs j
      where j.cleaned = false
        and not exists (
          select 1
          from public.aipify_unused_cleanup_v4_jobs child
          join public.aipify_unused_cleanup_v4_fks f
            on f.child_schema = child.schema_name
           and f.child_table = child.table_name
           and f.parent_schema = j.schema_name
           and f.parent_table = j.table_name
          where child.cleaned = false
            and not (child.schema_name = j.schema_name and child.table_name = j.table_name)
        )
      order by j.id
      limit 16
    loop
      if r.match_kind = 'row_id' then
        execute format(
          'delete from %I.%I where id::text in (
             select row_id from public.aipify_unused_cleanup_v4_ids
             where schema_name = %L and table_name = %L
           )',
          r.schema_name, r.table_name, r.schema_name, r.table_name
        );
      elsif r.match_kind = 'scope' then
        if r.match_column in ('tenant_id', 'customer_id', 'organization_id') then
          execute format(
            'delete from %I.%I where %I in (select customer_id from public.aipify_unused_cleanup_v4_targets)',
            r.schema_name, r.table_name, r.match_column
          );
        elsif r.match_column = 'company_id' then
          execute format(
            'delete from %I.%I where %I in (select company_id from public.aipify_unused_cleanup_v4_companies)',
            r.schema_name, r.table_name, r.match_column
          );
        elsif r.match_column = 'user_id' and r.schema_name = 'auth' then
          execute format(
            'delete from %I.%I where %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)',
            r.schema_name, r.table_name, r.match_column
          );
        elsif r.match_column = 'user_id' then
          execute format(
            'delete from %I.%I where %I in (select user_id from public.aipify_unused_cleanup_v4_users)
                or %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)',
            r.schema_name, r.table_name, r.match_column, r.match_column
          );
        elsif r.match_column = 'auth_user_id' then
          execute format(
            'delete from %I.%I where %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)',
            r.schema_name, r.table_name, r.match_column
          );
        else
          raise exception 'GUARD FAIL: unknown scope column';
        end if;
      elsif r.match_kind = 'parent_fk' then
        v_child_column := split_part(r.match_column, '>', 1);
        v_parent_schema := split_part(split_part(r.match_column, '>', 2), '.', 1);
        v_parent_table := split_part(split_part(r.match_column, '>', 2), '.', 2);
        if exists (
          select 1 from information_schema.columns
          where table_schema = v_parent_schema
            and table_name = v_parent_table
            and column_name = 'id'
        ) then
          execute format(
            'delete from %I.%I c
             using %I.%I p
             where c.%I = p.%I
               and p.id::text in (
                 select row_id from public.aipify_unused_cleanup_v4_ids
                 where schema_name = %L and table_name = %L
               )',
            r.schema_name,
            r.table_name,
            v_parent_schema,
            v_parent_table,
            v_child_column,
            (
              select parent_column
              from public.aipify_unused_cleanup_v4_fks
              where child_schema = r.schema_name
                and child_table = r.table_name
                and parent_schema = v_parent_schema
                and parent_table = v_parent_table
                and child_column = v_child_column
              limit 1
            ),
            v_parent_schema,
            v_parent_table
          );
        else
          execute format(
            'delete from %I.%I where %I::text in (
               select row_id from public.aipify_unused_cleanup_v4_ids
               where schema_name = %L and table_name = %L
             )',
            r.schema_name, r.table_name, v_child_column, v_parent_schema, v_parent_table
          );
        end if;
      else
        raise exception 'GUARD FAIL: unknown cleanup match kind';
      end if;

      update public.aipify_unused_cleanup_v4_jobs
      set cleaned = true
      where id = r.id;

      v_done := v_done + 1;
    end loop;

    if v_done = 0 then
      for r in
        select j.*
        from public.aipify_unused_cleanup_v4_jobs j
        where j.cleaned = false
        order by j.id
        limit 16
      loop
        if r.match_kind = 'row_id' then
          execute format(
            'delete from %I.%I where id::text in (
               select row_id from public.aipify_unused_cleanup_v4_ids
               where schema_name = %L and table_name = %L
             )',
            r.schema_name, r.table_name, r.schema_name, r.table_name
          );
        elsif r.match_kind = 'scope' then
          if r.match_column in ('tenant_id', 'customer_id', 'organization_id') then
            execute format(
              'delete from %I.%I where %I in (select customer_id from public.aipify_unused_cleanup_v4_targets)',
              r.schema_name, r.table_name, r.match_column
            );
          elsif r.match_column = 'company_id' then
            execute format(
              'delete from %I.%I where %I in (select company_id from public.aipify_unused_cleanup_v4_companies)',
              r.schema_name, r.table_name, r.match_column
            );
          elsif r.match_column = 'user_id' and r.schema_name = 'auth' then
            execute format(
              'delete from %I.%I where %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)',
              r.schema_name, r.table_name, r.match_column
            );
          elsif r.match_column = 'user_id' then
            execute format(
              'delete from %I.%I where %I in (select user_id from public.aipify_unused_cleanup_v4_users)
                  or %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)',
              r.schema_name, r.table_name, r.match_column, r.match_column
            );
          elsif r.match_column = 'auth_user_id' then
            execute format(
              'delete from %I.%I where %I in (select auth_user_id from public.aipify_unused_cleanup_v4_auth)',
              r.schema_name, r.table_name, r.match_column
            );
          else
            raise exception 'GUARD FAIL: unknown scope column';
          end if;
        elsif r.match_kind = 'parent_fk' then
          v_child_column := split_part(r.match_column, '>', 1);
          v_parent_schema := split_part(split_part(r.match_column, '>', 2), '.', 1);
          v_parent_table := split_part(split_part(r.match_column, '>', 2), '.', 2);
          execute format(
            'delete from %I.%I where %I::text in (
               select row_id from public.aipify_unused_cleanup_v4_ids
               where schema_name = %L and table_name = %L
             )',
            r.schema_name, r.table_name, v_child_column, v_parent_schema, v_parent_table
          );
        else
          raise exception 'GUARD FAIL: unknown cleanup match kind';
        end if;

        update public.aipify_unused_cleanup_v4_jobs
        set cleaned = true
        where id = r.id;

        v_done := v_done + 1;
      end loop;
    end if;

    set local session_replication_role = origin;
  exception
    when others then
      set local session_replication_role = origin;
      raise;
  end;

  if v_done = 0 and exists (select 1 from public.aipify_unused_cleanup_v4_jobs where cleaned = false) then
    raise exception 'GUARD FAIL: unused child-row cleanup made no progress';
  end if;
end;
$clean_batch$;

select
  count(*) filter (where cleaned = false) as remaining_to_clean,
  count(*) filter (where cleaned = true) as cleaned_count,
  current_setting('session_replication_role') as session_replication_role
from public.aipify_unused_cleanup_v4_jobs;
