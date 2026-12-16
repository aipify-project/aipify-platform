-- Rollback: YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1
-- Restores workflow_status / published_at for the sealed 674-row backup universe.
-- Does NOT delete backup / quarantine / reviewed evidence tables.

begin;

do $guard$
begin
  if not exists (select 1 from public._aipify_kc_live_publish_public_aipify_v1_backup) then
    raise exception 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1 rollback: backup empty; refusing';
  end if;
end
$guard$;

update public.knowledge_evolution_articles a
set
  workflow_status = b.workflow_status,
  published_at = b.published_at,
  updated_at = coalesce(b.prior_updated_at, a.updated_at)
from public._aipify_kc_live_publish_public_aipify_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'article_updated',
  'Restored prior workflow_status / published_at from live-publish backup.',
  jsonb_build_object(
    'restored_workflow', b.workflow_status,
    'pack', 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1',
    'heal', 'live_publish_public_aipify_v1_rollback',
    'was_quarantined', (q.id is not null)
  ),
  now()
from public._aipify_kc_live_publish_public_aipify_v1_backup b
left join public._aipify_kc_live_publish_public_aipify_v1_quarantine q on q.id = b.id;

commit;
