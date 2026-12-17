-- Rollback: YES_KC_LIVE_PUBLISH_PLATFORM_ADMIN_APPROVED_V1
-- Restores prior workflow_status / published_at from backup table.

begin;

update public.knowledge_evolution_articles a
set
  workflow_status = b.workflow_status,
  published_at = b.published_at,
  updated_at = now()
from public._aipify_kc_live_publish_platform_admin_approved_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'article_updated',
  'Rollback platform_admin approved publication (KC V2 Pack E).',
  jsonb_build_object(
    'restored_workflow', b.workflow_status,
    'pack', 'YES_KC_LIVE_PUBLISH_PLATFORM_ADMIN_APPROVED_V1',
    'heal', 'rollback'
  ),
  now()
from public._aipify_kc_live_publish_platform_admin_approved_v1_backup b;

commit;
