-- ROLLBACK candidate for 20261217210000_csp_list_eligible_academy_courses_v1.sql
-- Nondestructive to attempts, certifications, questions, and existing course published state.

drop function if exists public.csp_list_eligible_academy_courses(text);
drop function if exists public._csp_partner_authorized_for_org(uuid, uuid);
drop function if exists public._csp_academy_pick_locale(jsonb, text);

alter table public.csp_academy_courses
  drop constraint if exists csp_academy_courses_issuer_organization_id_fkey;

alter table public.csp_academy_courses
  drop column if exists audience,
  drop column if exists exam_question_count,
  drop column if exists chapter_count,
  drop column if exists artwork_url,
  drop column if exists summary_blocks,
  drop column if exists title_blocks,
  drop column if exists issuer_organization_id,
  drop column if exists issuer_kind;
