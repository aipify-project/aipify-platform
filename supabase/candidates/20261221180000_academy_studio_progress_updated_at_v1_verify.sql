-- READ-ONLY VERIFY — academy_studio_progress_updated_at_v1
select jsonb_build_object(
  'progress_table', to_regclass('public.academy_studio_course_progress') is not null,
  'updated_at_column', exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'academy_studio_course_progress'
       and column_name = 'updated_at'
  ),
  'updated_at_not_null', exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'academy_studio_course_progress'
       and column_name = 'updated_at'
       and is_nullable = 'NO'
  ),
  'participants_rpc', to_regprocedure('public.list_academy_studio_participants(text)') is not null,
  'participants_reads_updated_at',
    case
      when to_regprocedure('public.list_academy_studio_participants(text)') is null then false
      else position('p.updated_at' in pg_get_functiondef('public.list_academy_studio_participants(text)'::regprocedure)) > 0
    end,
  'progress_rows', (select count(*) from public.academy_studio_course_progress),
  'attempt_rows', (select count(*) from public.csp_academy_attempts),
  'certificate_rows', (select count(*) from public.csp_product_certifications)
) as academy_studio_progress_updated_at_verify;
