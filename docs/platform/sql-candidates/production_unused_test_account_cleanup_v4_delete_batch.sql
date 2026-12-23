-- Production cleanup V4: delete unused child rows by exact primary key.
-- Uses origin role so foreign-key checks remain active.
-- Deletes only leaf jobs. If no leaf job remains, the batch fails closed.
-- Repeat until remaining_to_clean = 0.
-- Not applied. Requires owner YES.

do $clean_batch$
declare
  r record;
  v_pk text;
  v_done int := 0;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_jobs') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v4_meta where jobs_built) then
    raise exception 'GUARD FAIL: cleanup V4 jobs have not been built';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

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
    limit 8
  loop
    select pk_columns[1] into v_pk
    from public.aipify_unused_cleanup_v4_ids
    where schema_name = r.schema_name
      and table_name = r.table_name
    limit 1;

    if v_pk is null then
      raise exception 'GUARD FAIL: unused table % has no recorded primary key', r.table_name;
    end if;

    execute format(
      'delete from %I.%I
       where %I::text in (
         select row_id from public.aipify_unused_cleanup_v4_ids
         where schema_name = %L and table_name = %L
       )',
      r.schema_name, r.table_name, v_pk, r.schema_name, r.table_name
    );

    update public.aipify_unused_cleanup_v4_jobs
    set cleaned = true
    where id = r.id;

    v_done := v_done + 1;
  end loop;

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
