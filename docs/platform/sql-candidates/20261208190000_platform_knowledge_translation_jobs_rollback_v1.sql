-- ROLLBACK CANDIDATE — NOT APPLIED
-- Task: AIPIFY_AGENT5_INTELLIGENT_KNOWLEDGE_TRANSLATION_MASTER_V1
-- Drops durable knowledge translation job RPCs/tables only.
-- Does NOT touch knowledge_evolution_articles or existing product translation_jobs.

drop function if exists public.list_platform_knowledge_translation_jobs(integer);
drop function if exists public.create_platform_knowledge_translation_job(jsonb, text);
drop table if exists public.platform_knowledge_translation_units;
drop table if exists public.platform_knowledge_translation_jobs;
