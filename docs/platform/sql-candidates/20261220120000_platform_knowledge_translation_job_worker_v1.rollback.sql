-- Nondestructive rollback for translation job worker RPCs only.
-- Does not drop existing job/unit tables or knowledge articles.

drop function if exists public.record_platform_knowledge_translation_unit(jsonb);
drop function if exists public.start_platform_knowledge_translation_job(uuid);
drop function if exists public.get_platform_knowledge_translation_job(uuid);
