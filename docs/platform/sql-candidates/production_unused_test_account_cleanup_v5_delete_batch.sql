-- Production cleanup V5: delete unused child rows by exact primary key.
-- Uses origin role so foreign-key checks remain active.
-- Deletes only leaf jobs. If no leaf job remains, the batch fails closed.
-- Repeat until remaining_to_clean = 0.
-- Not applied. Requires owner YES.

do $clean_batch$
declare
  r record;
  v_pk text;
  v_done int := 0;
  v_live int;
begin
  if to_regclass('public.aipify_unused_cleanup_v5_jobs') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v5_meta where jobs_built) then
    raise exception 'GUARD FAIL: cleanup V5 jobs have not been built';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  if not exists (select 1 from public.aipify_unused_cleanup_v5_meta where manifest_frozen and auth_locked) then
    raise exception 'GUARD FAIL: leftover manifest is not frozen or leftover Auth lock is missing';
  end if;

  if (select count(*) from auth.sessions where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0
     or (select count(*) from auth.refresh_tokens where user_id::text = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0 then
    raise exception 'GUARD FAIL: leftover session or refresh token appeared before delete batch';
  end if;

  if exists (
    select 1 from auth.flow_state
    where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
      and id::text not in (
        select row_id from public.aipify_unused_cleanup_v5_expected_ids
        where schema_name = 'auth' and table_name = 'flow_state'
      )
  ) then
    raise exception 'GUARD FAIL: leftover flow_state set changed before delete batch';
  end if;

  if not exists (
    select 1 from public.aipify_unused_cleanup_v5_jobs
    where schema_name = 'auth' and table_name = 'flow_state' and cleaned
  ) and (select count(*) from auth.flow_state where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 5 then
    raise exception 'GUARD FAIL: leftover flow_state count changed before delete batch';
  end if;

  for r in
    select j.*
    from public.aipify_unused_cleanup_v5_jobs j
    where j.cleaned = false
      and not exists (
        select 1
        from public.aipify_unused_cleanup_v5_jobs child
        join public.aipify_unused_cleanup_v5_fks f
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
    from public.aipify_unused_cleanup_v5_ids
    where schema_name = r.schema_name
      and table_name = r.table_name
    limit 1;

    if v_pk is null then
      raise exception 'GUARD FAIL: unused table % has no recorded primary key', r.table_name;
    end if;

    execute format(
      'select count(*) from %I.%I
       where %I::text in (
         select row_id from public.aipify_unused_cleanup_v5_ids
         where schema_name = %L and table_name = %L
       )',
      r.schema_name, r.table_name, v_pk, r.schema_name, r.table_name
    ) into v_live;

    if v_live <> (
      select count(*) from public.aipify_unused_cleanup_v5_ids
      where schema_name = r.schema_name and table_name = r.table_name
    ) then
      raise exception 'GUARD FAIL: approved leftover primary keys vanished before delete of %', r.table_name;
    end if;

    execute format(
      'delete from %I.%I
       where %I::text in (
         select row_id from public.aipify_unused_cleanup_v5_ids
         where schema_name = %L and table_name = %L
       )',
      r.schema_name, r.table_name, v_pk, r.schema_name, r.table_name
    );

    update public.aipify_unused_cleanup_v5_jobs
    set cleaned = true
    where id = r.id;

    v_done := v_done + 1;
  end loop;

  if v_done = 0 and exists (select 1 from public.aipify_unused_cleanup_v5_jobs where cleaned = false) then
    raise exception 'GUARD FAIL: unused child-row cleanup made no progress';
  end if;
end;
$clean_batch$;

select
  count(*) filter (where cleaned = false) as remaining_to_clean,
  count(*) filter (where cleaned = true) as cleaned_count,
  current_setting('session_replication_role') as session_replication_role
from public.aipify_unused_cleanup_v5_jobs;
