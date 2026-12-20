-- Production cleanup V4: delete unused fixture rows from the next 8 queued columns.
-- Repeat until remaining_to_clean = 0. Each call is one small transaction.
-- session_replication_role is set to replica only for this batch, then restored.
-- Preserved customer and company IDs are never selected.
-- Not applied. Requires owner YES.

do $clean_batch$
declare
  r record;
  v_done int := 0;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_targets') is null
     or to_regclass('public.aipify_unused_cleanup_v4_companies') is null
     or to_regclass('public.aipify_unused_cleanup_v4_jobs') is null then
    raise exception 'GUARD FAIL: cleanup V4 prepare has not been applied';
  end if;

  begin
    set local session_replication_role = replica;

    for r in
      select *
      from public.aipify_unused_cleanup_v4_jobs
      where cleaned = false
      order by id
      limit 8
    loop
      if r.id_set = 'customer' then
        execute format(
          'delete from %I.%I where %I in (select customer_id from public.aipify_unused_cleanup_v4_targets)',
          r.schema_name,
          r.table_name,
          r.column_name
        );
      elsif r.id_set = 'company' then
        execute format(
          'delete from %I.%I where %I in (select company_id from public.aipify_unused_cleanup_v4_companies)',
          r.schema_name,
          r.table_name,
          r.column_name
        );
      else
        raise exception 'GUARD FAIL: unknown cleanup id set';
      end if;

      update public.aipify_unused_cleanup_v4_jobs
      set cleaned = true
      where id = r.id;

      v_done := v_done + 1;
    end loop;

    set local session_replication_role = origin;
  exception
    when others then
      set local session_replication_role = origin;
      raise;
  end;

  if v_done = 0 then
    raise notice 'CLEANUP_V4_CHILD_CLEAN_COMPLETE';
  end if;
end;
$clean_batch$;

select
  count(*) filter (where cleaned = false) as remaining_to_clean,
  count(*) filter (where cleaned = true) as cleaned_count,
  current_setting('session_replication_role') as session_replication_role
from public.aipify_unused_cleanup_v4_jobs;
