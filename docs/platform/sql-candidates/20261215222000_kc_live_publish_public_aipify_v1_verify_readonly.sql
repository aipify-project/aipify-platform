-- VERIFY READ-ONLY — YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1 (exact reviewed set)
-- Expected after APPLY:
--   reviewed_published=662 · quarantine_review_required=12
--   backup_rows=674 · reviewed_rows=662 · quarantine_rows=12

select
  (
    select count(*)::int
    from public.knowledge_evolution_articles a
    join public._aipify_kc_live_publish_public_aipify_v1_reviewed r on r.id = a.id
    where a.workflow_status = 'published'
  ) as reviewed_published,
  (
    select count(*)::int
    from public.knowledge_evolution_articles a
    join public._aipify_kc_live_publish_public_aipify_v1_quarantine q on q.id = a.id
    where a.workflow_status = 'review_required'
  ) as quarantine_review_required,
  (select count(*)::int from public._aipify_kc_live_publish_public_aipify_v1_backup) as backup_rows,
  (select count(*)::int from public._aipify_kc_live_publish_public_aipify_v1_reviewed) as reviewed_rows,
  (select count(*)::int from public._aipify_kc_live_publish_public_aipify_v1_quarantine) as quarantine_rows,
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and workflow_status = 'published'
      and not ('public_aipify' = any(coalesce(audiences, '{}'::text[])))
  )::int as published_non_public_aipify_should_remain_zero_from_pack_c
from public.knowledge_evolution_articles;
