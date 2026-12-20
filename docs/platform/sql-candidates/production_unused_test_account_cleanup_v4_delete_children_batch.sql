-- Production cleanup V4: delete unused fixture rows from one child table.
-- Repeat until remaining_to_clean = 0. Each call is one small transaction.
-- Preserved customer rows are never selected.
-- Not applied. Requires owner YES.

do $clean_child$
declare
  r record;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_targets') is null
     or to_regclass('public.aipify_unused_cleanup_v4_fks') is null then
    raise exception 'GUARD FAIL: cleanup V4 prepare has not been applied';
  end if;

  if exists (
    select 1 from public.aipify_unused_cleanup_v4_fks where dropped = false
  ) then
    raise exception 'GUARD FAIL: foreign keys must be dropped before child cleanup';
  end if;

  select * into r
  from public.aipify_unused_cleanup_v4_fks
  where child_cleaned = false
  order by id
  limit 1;

  if r.id is null then
    raise notice 'CLEANUP_V4_CHILD_CLEAN_COMPLETE';
    return;
  end if;

  execute format(
    'delete from %I.%I where %I in (select customer_id from public.aipify_unused_cleanup_v4_targets)',
    r.schema_name,
    r.table_name,
    r.column_name
  );

  update public.aipify_unused_cleanup_v4_fks
  set child_cleaned = true
  where schema_name = r.schema_name
    and table_name = r.table_name
    and column_name = r.column_name;
end;
$clean_child$;

select
  count(*) filter (where child_cleaned = false) as remaining_to_clean,
  count(*) filter (where child_cleaned = true) as cleaned_count
from public.aipify_unused_cleanup_v4_fks;
