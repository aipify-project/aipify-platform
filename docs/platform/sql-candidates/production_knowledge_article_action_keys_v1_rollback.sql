-- Production rollback companion — Knowledge article action_keys V1
-- Token companion for: YES_PRODUCTION_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_QBCQOIX
-- Environment: qbcqoixhrvhnuwphefvw ONLY
-- Nondestructive default: keep additive column; restore prior projection/import
-- from last applied Core contract if required. No automatic rollback.

begin;

-- Optional (default OFF):
-- alter table public.knowledge_evolution_articles drop column if exists action_keys;

commit;
