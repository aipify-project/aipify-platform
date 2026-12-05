-- Staging rollback companion — Knowledge article action_keys V1
-- Token companion for: YES_STAGING_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_AUEDUGIH
-- Environment: auedugihkduoaikfusqe ONLY
-- Nondestructive default: keep additive column; restore prior projection without action_keys
-- by re-applying the previously applied Core contract projection if required.
-- Optional hard drop (commented): only if operator explicitly chooses column removal.

begin;

-- Optional (default OFF):
-- alter table public.knowledge_evolution_articles drop column if exists action_keys;

-- Import/projection functions should be restored from the last applied Core contract
-- candidate for this environment (Production V2 / Staging remaining), not invented here.

commit;
