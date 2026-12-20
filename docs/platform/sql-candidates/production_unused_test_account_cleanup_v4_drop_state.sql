-- Production cleanup V4: drop temporary state tables after foreign keys are restored.
-- Not applied. Requires owner YES.

do $drop_state$
begin
  if to_regclass('public.aipify_unused_cleanup_v4_fks') is not null
     and exists (
       select 1 from public.aipify_unused_cleanup_v4_fks
       where dropped = true and restored = false
     ) then
    raise exception 'GUARD FAIL: foreign keys are not fully restored';
  end if;

  drop table if exists public.aipify_unused_cleanup_v4_fks;
  drop table if exists public.aipify_unused_cleanup_v4_targets;
end;
$drop_state$;
