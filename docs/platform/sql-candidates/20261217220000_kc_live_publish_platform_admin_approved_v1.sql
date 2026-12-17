-- AIPIFY KC V2 — Controlled publication (platform_admin · approved only)
-- Token: YES_KC_LIVE_PUBLISH_PLATFORM_ADMIN_APPROVED_V1
-- Prerequisites: Packs A–B applied (classification + kompis_retrieval purpose).
-- Scope: ownership_scope=aipify_internal AND audience platform_admin
--         AND classified AND kompis_retrieval AND workflow_status=approved
-- Does NOT publish drafts or review_required rows.
-- Does NOT publish public_aipify / app_customer / partner corpora.
-- Does NOT touch Website Kompis frozen chain.
-- Projected Production rows (RO 2026-12-17): 2

begin;

create table if not exists public._aipify_kc_live_publish_platform_admin_approved_v1_backup (
  id uuid primary key,
  workflow_status text not null,
  published_at timestamptz,
  audience_classification_status text not null,
  visibility_purposes text[] not null,
  prior_updated_at timestamptz,
  backed_up_at timestamptz not null default now()
);

delete from public._aipify_kc_live_publish_platform_admin_approved_v1_backup;

insert into public._aipify_kc_live_publish_platform_admin_approved_v1_backup (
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
  and 'platform_admin' = any(coalesce(audiences, '{}'::text[]))
  and audience_classification_status = 'classified'
  and 'kompis_retrieval' = any(coalesce(visibility_purposes, '{}'::text[]))
  and workflow_status = 'approved'
  and not ('public_aipify' = any(coalesce(audiences, '{}'::text[])));

update public.knowledge_evolution_articles a
set
  workflow_status = 'published',
  published_at = coalesce(a.published_at, now()),
  updated_at = now()
from public._aipify_kc_live_publish_platform_admin_approved_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'publication_completed',
  'Controlled live publication for platform_admin approved knowledge (KC V2 Pack E).',
  jsonb_build_object(
    'prior_workflow', b.workflow_status,
    'next_workflow', 'published',
    'pack', 'YES_KC_LIVE_PUBLISH_PLATFORM_ADMIN_APPROVED_V1',
    'heal', 'live_publish_platform_admin_approved_v1'
  ),
  now()
from public._aipify_kc_live_publish_platform_admin_approved_v1_backup b;

commit;
