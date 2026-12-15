-- VERIFY READ-ONLY — YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1
-- Expected after APPLY (post A+B): published_public_aipify = 674; remaining_unpub_public_aipify = 0

select
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and 'public_aipify' = any(coalesce(audiences, '{}'::text[]))
      and workflow_status = 'published'
  )::int as published_public_aipify,
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and 'public_aipify' = any(coalesce(audiences, '{}'::text[]))
      and workflow_status in ('draft', 'review_required', 'approved')
      and audience_classification_status = 'classified'
      and (
        'faq_display' = any(coalesce(visibility_purposes, '{}'::text[]))
        or 'kompis_retrieval' = any(coalesce(visibility_purposes, '{}'::text[]))
      )
  )::int as remaining_unpub_public_aipify,
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and workflow_status = 'published'
      and not ('public_aipify' = any(coalesce(audiences, '{}'::text[])))
  )::int as published_non_public_aipify_should_remain_zero_from_pack_c,
  (select count(*)::int from public._aipify_kc_live_publish_public_aipify_v1_backup) as backup_rows
from public.knowledge_evolution_articles;
