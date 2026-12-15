-- VERIFY READ-ONLY — YES_KC_CLASSIFICATION_HEAL_AIPIFY_INTERNAL_V1
-- Expected after APPLY: pending_with_audiences = 0; classified_with_audiences >= 6215

select
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and audience_classification_status = 'pending_classification'
      and cardinality(coalesce(audiences, '{}'::text[])) > 0
  )::int as pending_with_audiences,
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and audience_classification_status = 'classified'
      and cardinality(coalesce(audiences, '{}'::text[])) > 0
  )::int as classified_with_audiences,
  (select count(*)::int from public._aipify_kc_classification_heal_v1_backup) as backup_rows,
  count(*)::int as total_evolution_articles
from public.knowledge_evolution_articles;
