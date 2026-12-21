-- READONLY VERIFY for Academy Studio CSP catalog adoption V1.1.
select
  (exists (
    select 1 from pg_attribute
     where attrelid = 'public.academy_studio_questions'::regclass
       and attname = 'question_blocks' and not attisdropped
  )) as studio_question_blocks_column,
  (exists (
    select 1 from pg_attribute
     where attrelid = 'public.academy_studio_questions'::regclass
       and attname = 'csp_question_id' and not attisdropped
  )) as studio_csp_question_id_column,
  (
    select count(*)::int
      from public.academy_studio_courses
     where csp_issuer_kind = 'platform'
       and csp_course_key in ('kompis_web_v1', 'kompis_bedrift_v1', 'sales_partner_v1')
       and status = 'published'
  ) as adopted_platform_studio_courses,
  (
    select count(*)::int
      from public.csp_academy_courses
     where issuer_kind = 'platform'
       and published = true
  ) as published_platform_csp_courses,
  (
    select count(*)::int
      from public.csp_academy_questions q
      join public.csp_academy_courses c on c.id = q.course_id
     where c.issuer_kind = 'platform' and c.published = true
  ) as published_platform_question_rows,
  (
    select count(*)::int
      from public.csp_academy_questions q
      join public.csp_academy_courses c on c.id = q.course_id
     where c.issuer_kind = 'platform'
       and c.published = true
       and q.question_blocks ? 'locales'
       and jsonb_typeof(q.question_blocks->'locales') = 'object'
  ) as published_platform_questions_with_locale_prompts,
  (
    select count(*)::int from public.csp_academy_attempts
  ) as preserved_attempt_rows,
  (
    select count(*)::int from public.csp_product_certifications
  ) as preserved_certificate_rows,
  (coalesce((
     select pg_get_functiondef('public._csp_copy_studio_questions_to_core(uuid,uuid,text)'::regprocedure)
            not like '%delete from public.csp_academy_questions%'
   ), false)) as copy_does_not_wipe_core_bank,
  (coalesce((
     select pg_get_functiondef('public.csp_sync_academy_studio_to_seller_catalog(uuid,text,text,text,uuid,text,text,boolean)'::regprocedure)
            like '%_csp_copy_studio_questions_to_core(v_studio.id, v_row.id, v_locale)%'
   ), false)) as sync_copies_platform_and_company_questions,
  (coalesce((
     select pg_get_functiondef('public.get_academy_studio_center(text)'::regprocedure)
            like '%csp_product_certifications%'
   ), false)) as center_counts_core_certificates,
  (to_regprocedure('public.upsert_academy_studio_question(uuid,text,jsonb,text,uuid,jsonb)') is not null)
    as studio_question_upsert_rpc,
  (to_regprocedure('public.delete_academy_studio_question(uuid)') is not null)
    as studio_question_delete_rpc,
  (coalesce((
     select pg_get_functiondef('public._ast284_build_course_row(public.academy_studio_courses)'::regprocedure)
            like '%correct_answer%'
   ), false)) as studio_row_returns_correct_answer,
  (not exists (
    select 1 from public.academy_studio_courses
     where csp_issuer_kind = 'platform'
       and csp_course_key in ('kompis_web_v1', 'kompis_bedrift_v1', 'sales_partner_v1')
       and exam_question_count = 0
  )) as adopted_studio_count_not_zero;
