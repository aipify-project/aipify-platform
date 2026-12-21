-- VERIFY candidate for academy studio course cover V1.
-- Read-only. Does not write course, media, exam, or certificate rows.
-- Missing objects return false instead of throwing, so pre-apply checks stay honest.

select
  exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'academy_studio_courses' and column_name = 'cover_url'
  ) as studio_cover_url_column,
  exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'academy_studio_courses' and column_name = 'cover_alt'
  ) as studio_cover_alt_column,
  exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'academy_studio_courses' and column_name = 'cover_caption'
  ) as studio_cover_caption_column,
  to_regprocedure('public.set_academy_studio_course_cover(uuid,text,text,text)') is not null as cover_setter_rpc,
  exists (
    select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = '_ast284_build_course_row'
       and pg_get_functiondef(p.oid) like '%cover_url%'
  ) as studio_row_returns_cover,
  exists (
    select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = 'set_academy_studio_course_cover'
       and pg_get_functiondef(p.oid) like '%artwork_url%'
  ) as setter_copies_catalog_artwork,
  (
    select count(*)::int from public.academy_studio_courses
     where status = 'published' and csp_issuer_kind = 'platform' and csp_course_id is not null
  ) as published_linked_platform_courses,
  (
    select count(*)::int from public.csp_academy_attempts
  ) as attempt_rows,
  (
    select count(*)::int from public.csp_product_certifications
  ) as certificate_rows;
