-- Production cleanup V4: restore one dropped foreign key from the snapshot.
-- Repeat until remaining_to_restore = 0.
-- Not applied. Requires owner YES.

do $restore_fk$
declare
  r record;
begin
  if to_regclass('public.aipify_unused_cleanup_v4_fks') is null then
    raise exception 'GUARD FAIL: cleanup V4 foreign-key snapshot missing';
  end if;

  if exists (
    select 1 from public.customers
    where customer_number in (
      'AIP-000043','AIP-000044','AIP-000045','AIP-000046','AIP-000047','AIP-000048',
      'AIP-E2E-ACADEMY-ISSUER','AIP-E2E-ACADEMY-SELLER'
    )
  ) then
    raise exception 'GUARD FAIL: unused customer targets still present';
  end if;

  select * into r
  from public.aipify_unused_cleanup_v4_fks
  where dropped = true
    and restored = false
  order by id
  limit 1;

  if r.id is null then
    raise notice 'CLEANUP_V4_RESTORE_FK_COMPLETE';
    return;
  end if;

  execute format(
    'alter table %I.%I add constraint %I %s',
    r.schema_name,
    r.table_name,
    r.constraint_name,
    r.constraint_def
  );

  update public.aipify_unused_cleanup_v4_fks
  set restored = true
  where id = r.id;
end;
$restore_fk$;

select
  count(*) filter (where restored = false) as remaining_to_restore,
  count(*) filter (where restored = true) as restored_count
from public.aipify_unused_cleanup_v4_fks;
