-- PLATFORM KOMPIS ANSWER FEEDBACK V1 ROLLBACK (candidate — DO NOT APPLY without owner YES)
-- Nondestructive preference: disable write path by dropping RPC; retain table history unless owner explicitly requests drop.

revoke all on function public.record_platform_kompis_answer_feedback(text, text, text, text, text, text) from public, anon, authenticated;
drop function if exists public.record_platform_kompis_answer_feedback(text, text, text, text, text, text);

-- History retained by default. Uncomment only with explicit owner destruction YES:
-- drop table if exists public.platform_kompis_answer_feedback;
