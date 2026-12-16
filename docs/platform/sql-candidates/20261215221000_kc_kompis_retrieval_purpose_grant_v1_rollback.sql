-- Rollback: YES_KC_KOMPIS_RETRIEVAL_PURPOSE_GRANT_V1

begin;

update public.knowledge_evolution_articles a
set
  visibility_purposes = b.visibility_purposes,
  updated_at = coalesce(b.prior_updated_at, a.updated_at)
from public._aipify_kc_kompis_purpose_grant_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'article_updated',
  'Restored prior visibility_purposes from P0 purpose-grant backup.',
  jsonb_build_object(
    'restored_purposes', to_jsonb(b.visibility_purposes),
    'pack', 'YES_KC_KOMPIS_RETRIEVAL_PURPOSE_GRANT_V1',
    'heal', 'kompis_purpose_grant_v1_rollback'
  ),
  now()
from public._aipify_kc_kompis_purpose_grant_v1_backup b;

commit;
