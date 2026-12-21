-- CANDIDATE ONLY — not applied without an exact owner YES naming this pack.
-- AIPIFY_ACADEMY_STUDIO_PROGRESS_UPDATED_AT_V1
-- Purpose: restore academy_studio_course_progress.updated_at so
-- list_academy_studio_participants can return per-course participant rows.
-- Staging currently lacks this V7 column. Production already has it.
-- Does not change courses, attempts, certificates, covers, or language rows.

do $preflight$
begin
  if to_regclass('public.academy_studio_course_progress') is null then
    raise exception 'academy_studio_progress_updated_at_preflight_missing_table' using errcode = 'P0001';
  end if;
end
$preflight$;

alter table public.academy_studio_course_progress
  add column if not exists updated_at timestamptz;

update public.academy_studio_course_progress
   set updated_at = coalesce(completed_at, started_at, now())
 where updated_at is null;

alter table public.academy_studio_course_progress
  alter column updated_at set default now();

alter table public.academy_studio_course_progress
  alter column updated_at set not null;
