-- ROLLBACK candidate for 20261217210000_csp_list_eligible_academy_courses_v1.sql
-- Nondestructive to attempts, certifications, questions, and existing course rows' published state.
-- Drop RPC first (Agent 1 final signature), then additive columns.

drop function if exists public.csp_list_eligible_academy_courses(text);

alter table public.csp_academy_courses
  drop column if exists audience,
  drop column if exists exam_question_count,
  drop column if exists chapter_count,
  drop column if exists artwork_url,
  drop column if exists summary_blocks,
  drop column if exists title_blocks,
  drop column if exists issuer_company_id,
  drop column if exists issuer_kind;
