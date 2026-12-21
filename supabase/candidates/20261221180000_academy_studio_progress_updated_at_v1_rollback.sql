-- NONDESTRUCTIVE ROLLBACK — academy_studio_progress_updated_at_v1
-- Leaves academy_studio_course_progress.updated_at in place.
-- Dropping the column would remove progress timestamps and is not required
-- to restore the previous participants list failure mode.
-- Production already had this column before this pack.
select jsonb_build_object(
  'rollback', 'nondestructive',
  'updated_at_column_retained', exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'academy_studio_course_progress'
       and column_name = 'updated_at'
  )
) as academy_studio_progress_updated_at_rollback;
