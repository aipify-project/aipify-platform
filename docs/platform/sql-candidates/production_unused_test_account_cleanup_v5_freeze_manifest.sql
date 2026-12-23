-- Production cleanup V5: freeze the expanded leftover ID set against the approved 48-row manifest.
-- Apply does not accept extra leftover IDs discovered after approval.
-- Not applied. Requires owner YES.

do $freeze$
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null then
    raise exception 'GUARD FAIL: cleanup V5 prepare has not been applied';
  end if;

  if not exists (
    select 1 from public.aipify_unused_cleanup_v5_meta
    where scoped_seeded and refs_seeded and fixed_point
  ) then
    raise exception 'GUARD FAIL: unused ID expansion has not reached a fixed point';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v5_fks where expanded = false)
     or exists (select 1 from public.aipify_unused_cleanup_v5_scope_cols where seeded = false)
     or exists (select 1 from public.aipify_unused_cleanup_v5_ref_cols where seeded = false) then
    raise exception 'GUARD FAIL: unused ID expansion is incomplete';
  end if;

  if (select count(*) from public.aipify_unused_cleanup_v5_expected_ids) <> 48 then
    raise exception 'GUARD FAIL: approved leftover manifest is not 48 rows';
  end if;

  if (select count(*) from public.aipify_unused_cleanup_v5_ids) <> 48 then
    raise exception 'GUARD FAIL: expanded leftover ID count is not 48';
  end if;

  if exists (
    select schema_name, table_name, row_id from public.aipify_unused_cleanup_v5_ids
    except
    select schema_name, table_name, row_id from public.aipify_unused_cleanup_v5_expected_ids
  ) or exists (
    select schema_name, table_name, row_id from public.aipify_unused_cleanup_v5_expected_ids
    except
    select schema_name, table_name, row_id from public.aipify_unused_cleanup_v5_ids
  ) then
    raise exception 'GUARD FAIL: expanded leftover primary keys do not match the approved manifest';
  end if;

  if exists (
    select 1 from public.aipify_unused_cleanup_v5_ids
    where row_id in (
      '3ed275a4-37e5-4d28-973f-5fe93979326e',
      '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86',
      'aa609aba-673d-4f2d-89b9-8ce247966019'
    )
  ) then
    raise exception 'GUARD FAIL: excluded new identity entered unused ID set';
  end if;

  update public.aipify_unused_cleanup_v5_meta set manifest_frozen = true;
end;
$freeze$;

select
  (select manifest_frozen from public.aipify_unused_cleanup_v5_meta) as manifest_frozen,
  (select count(*) from public.aipify_unused_cleanup_v5_ids) as unused_id_count,
  (select count(*) from public.aipify_unused_cleanup_v5_expected_ids) as expected_id_count;
