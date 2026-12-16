-- Rollback: YES_KC_CLASSIFICATION_HEAL_AIPIFY_INTERNAL_V1
-- Restores audience_classification_status from durable backup. No deletes of articles.

begin;

update public.knowledge_evolution_articles a
set
  audience_classification_status = b.audience_classification_status,
  updated_at = coalesce(b.prior_updated_at, a.updated_at)
from public._aipify_kc_classification_heal_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'article_updated',
  'Restored prior audience_classification_status from P0 heal backup.',
  jsonb_build_object(
    'restored_status', b.audience_classification_status,
    'pack', 'YES_KC_CLASSIFICATION_HEAL_AIPIFY_INTERNAL_V1',
    'heal', 'classification_heal_v1_rollback'
  ),
  now()
from public._aipify_kc_classification_heal_v1_backup b;

commit;
