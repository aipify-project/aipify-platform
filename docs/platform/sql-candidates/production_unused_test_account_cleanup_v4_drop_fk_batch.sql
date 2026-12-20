-- Production cleanup V4: drop one snapshotted customer/organization foreign key.
-- Repeat until remaining_to_drop = 0. Each call is one small transaction.
-- Not applied. Requires owner YES.

do $drop_fk$
declare
  r record;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_fks') is null then
    raise exception 'GUARD FAIL: cleanup V4 prepare has not been applied';
  end if;

  select * into r
  from public.aipify_unused_cleanup_v4_fks
  where dropped = false
  order by id
  limit 1;

  if r.id is null then
    raise notice 'CLEANUP_V4_DROP_FK_COMPLETE';
    return;
  end if;

  execute format(
    'alter table %I.%I drop constraint %I',
    r.schema_name,
    r.table_name,
    r.constraint_name
  );

  update public.aipify_unused_cleanup_v4_fks
  set dropped = true
  where id = r.id;
end;
$drop_fk$;

select
  count(*) filter (where dropped = false) as remaining_to_drop,
  count(*) filter (where dropped = true) as dropped_count
from public.aipify_unused_cleanup_v4_fks;
