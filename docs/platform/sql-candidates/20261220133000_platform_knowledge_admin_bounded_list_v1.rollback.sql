-- Rollback bounded Knowledge Center admin list/action RPCs.
-- Existing catalog reader/writer remain unchanged.
drop function if exists public.list_platform_knowledge_admin_articles(text, jsonb, integer, integer, boolean);
drop function if exists public.record_platform_knowledge_admin_action(jsonb);
drop function if exists public._kc_admin_article_kind(public.knowledge_evolution_articles);
drop function if exists public._kc_admin_article_locale(public.knowledge_evolution_articles);
