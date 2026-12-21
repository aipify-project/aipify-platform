-- SQL CANDIDATE ROLLBACK — NOT APPLIED
-- Drops the repaired APP knowledge reader. Articles remain unchanged.
drop function if exists public.get_app_portal_published_knowledge_article(text, text);
drop function if exists public.get_app_portal_published_knowledge_article(uuid, text);
drop function if exists public.list_app_portal_published_knowledge(text, text, text, integer, integer);
drop function if exists public._app_kc_require_authenticated_account();
drop function if exists public._app_kc_article_eligible(text[], text, text[], text);
drop function if exists public._app_kc_audience_allowed(text[]);
