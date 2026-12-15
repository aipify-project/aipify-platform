-- VERIFY READ-ONLY — YES_KC_KOMPIS_RETRIEVAL_PURPOSE_GRANT_V1
-- Expected after APPLY: missing_kompis_with_faq = 0; backup_rows = 6120

select
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and 'faq_display' = any(coalesce(visibility_purposes, '{}'::text[]))
      and not ('kompis_retrieval' = any(coalesce(visibility_purposes, '{}'::text[])))
  )::int as missing_kompis_with_faq,
  count(*) filter (
    where ownership_scope = 'aipify_internal'
      and 'faq_display' = any(coalesce(visibility_purposes, '{}'::text[]))
      and 'kompis_retrieval' = any(coalesce(visibility_purposes, '{}'::text[]))
  )::int as faq_and_kompis,
  (select count(*)::int from public._aipify_kc_kompis_purpose_grant_v1_backup) as backup_rows
from public.knowledge_evolution_articles;
