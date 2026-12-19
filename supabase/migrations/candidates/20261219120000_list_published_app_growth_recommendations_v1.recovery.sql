-- Recovery for list_published_app_growth_recommendations_v1
-- PREPARED ONLY — apply only as rollback after a granted YES for the forward candidate.

revoke all on function public.list_published_app_growth_recommendations(text, text) from authenticated;
drop function if exists public.list_published_app_growth_recommendations(text, text);
