-- Nondestructive rollback for csp_academy_active_exam_session_v1.
-- Does not touch attempts, certifications, questions, or course rows.

drop function if exists public.csp_get_academy_exam_session_for_auth(uuid);
drop function if exists public.csp_end_academy_exam_session(text);
drop function if exists public.csp_begin_academy_exam_session(uuid, text, text, integer);
drop table if exists public.csp_academy_active_exam_sessions;
