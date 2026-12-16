-- AIPIFY KC P0 — Controlled live publication (public_aipify audience only)
-- Token: YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1
-- Prerequisites (must already be applied):
--   YES_KC_CLASSIFICATION_HEAL_AIPIFY_INTERNAL_V1
--   YES_KC_KOMPIS_RETRIEVAL_PURPOSE_GRANT_V1 (recommended for Kompis ask)
-- Scope: ownership_scope=aipify_internal AND audience public_aipify
--         AND classified AND (faq_display OR kompis_retrieval)
-- Does NOT delete content. Does NOT touch Website Kompis frozen chain.
-- Does NOT publish app_customer / partner / platform_admin corpora.

begin;

create table if not exists public._aipify_kc_live_publish_public_aipify_v1_backup (
  id uuid primary key,
  workflow_status text not null,
  published_at timestamptz,
  audience_classification_status text not null,
  visibility_purposes text[] not null,
  prior_updated_at timestamptz,
  backed_up_at timestamptz not null default now()
);

delete from public._aipify_kc_live_publish_public_aipify_v1_backup;

insert into public._aipify_kc_live_publish_public_aipify_v1_backup (
  id, workflow_status, published_at, audience_classification_status,
  visibility_purposes, prior_updated_at
)
select
  id,
  workflow_status,
  published_at,
  audience_classification_status,
  coalesce(visibility_purposes, '{}'::text[]),
  updated_at
from public.knowledge_evolution_articles
where ownership_scope = 'aipify_internal'
  and 'public_aipify' = any(coalesce(audiences, '{}'::text[]))
  and audience_classification_status = 'classified'
  and (
    'faq_display' = any(coalesce(visibility_purposes, '{}'::text[]))
    or 'kompis_retrieval' = any(coalesce(visibility_purposes, '{}'::text[]))
  )
  and workflow_status in ('draft', 'review_required', 'approved')
  and not ('merchant_sales_partner' = any(coalesce(audiences, '{}'::text[]))
           and program_scope is null);

update public.knowledge_evolution_articles a
set
  workflow_status = 'published',
  published_at = coalesce(a.published_at, now()),
  updated_at = now()
from public._aipify_kc_live_publish_public_aipify_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'publication_completed',
  'Controlled live publication for public_aipify audience (P0).',
  jsonb_build_object(
    'prior_workflow', b.workflow_status,
    'next_workflow', 'published',
    'pack', 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1',
    'heal', 'live_publish_public_aipify_v1'
  ),
  now()
from public._aipify_kc_live_publish_public_aipify_v1_backup b;

commit;
