-- AIPIFY KC P0 — Controlled live publication (public_aipify, reviewed set only)
-- Token: YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1
-- Prerequisites (must already be applied):
--   YES_KC_CLASSIFICATION_HEAL_AIPIFY_INTERNAL_V1
--   YES_KC_KOMPIS_RETRIEVAL_PURPOSE_GRANT_V1 (recommended for Kompis ask)
-- Editorial review (V5): classification alone is NOT approval.
--   Candidate universe at seal: 674 rows matching scope below.
--   Quarantine (12): 1 null-locale unverified draft + 11 app_customer+public_aipify
--     dual-audience commercial purchase FAQs (audience boundary).
--   Reviewed publish set: 662 (674 − 12).
-- Does NOT delete content. Does NOT touch Website Kompis frozen chain.
-- Does NOT publish app_customer / partner / platform_admin-only corpora.

begin;

create table if not exists public._aipify_kc_live_publish_public_aipify_v1_backup (
  id uuid primary key,
  workflow_status text not null,
  published_at timestamptz,
  audience_classification_status text not null,
  visibility_purposes text[] not null,
  audiences text[] not null,
  locale text,
  prior_updated_at timestamptz,
  backed_up_at timestamptz not null default now()
);

create table if not exists public._aipify_kc_live_publish_public_aipify_v1_quarantine (
  id uuid primary key,
  quarantine_reason text not null,
  slug text,
  backed_up_at timestamptz not null default now()
);

delete from public._aipify_kc_live_publish_public_aipify_v1_quarantine;
delete from public._aipify_kc_live_publish_public_aipify_v1_backup;

-- Full candidate universe (674 expected at seal) — rollback evidence for all
insert into public._aipify_kc_live_publish_public_aipify_v1_backup (
  id, workflow_status, published_at, audience_classification_status,
  visibility_purposes, audiences, locale, prior_updated_at
)
select
  id,
  workflow_status,
  published_at,
  audience_classification_status,
  coalesce(visibility_purposes, '{}'::text[]),
  coalesce(audiences, '{}'::text[]),
  locale,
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

-- Exact quarantine set from V5 editorial review (12)
insert into public._aipify_kc_live_publish_public_aipify_v1_quarantine (
  id, quarantine_reason, slug
)
select
  b.id,
  case
    when b.id = '2d065fed-bb86-484c-9319-a51f3eea8930'::uuid
      then 'null_locale_unverified_draft'
    else 'audience_boundary_app_customer_mixed'
  end,
  a.slug
from public._aipify_kc_live_publish_public_aipify_v1_backup b
join public.knowledge_evolution_articles a on a.id = b.id
where b.id in (
  '2d065fed-bb86-484c-9319-a51f3eea8930'::uuid,
  'd8bdf45b-eddb-4d2a-91ac-8a61879cc1ef'::uuid,
  'fc3242f8-5da4-4e20-8ff3-c8b48cada9bd'::uuid,
  '5bd1e7b6-6591-4ac0-b45f-72fbe43b9c75'::uuid,
  'ea65c149-edda-4b52-b09e-cc2b70dc1f3d'::uuid,
  '1ef2317c-f4b1-4b86-9f1e-b62140c6ebb6'::uuid,
  '8f0384ab-ac57-46be-8e77-1acdec8ffe90'::uuid,
  '5b3a4bc0-b53b-4467-ab2f-310fd587ce37'::uuid,
  '5ad402db-88dc-461a-9957-e45b84216bdc'::uuid,
  '0b1033bf-3f2f-411c-9c22-a2254e6f6f26'::uuid,
  '8a083d30-2d2d-4955-88c2-4b8905182f15'::uuid,
  'b42c882e-5629-4a32-858c-88b65086aee9'::uuid
);

-- Quarantine: hold unpublished; force review_required for editorial follow-up
update public.knowledge_evolution_articles a
set
  workflow_status = 'review_required',
  updated_at = now()
from public._aipify_kc_live_publish_public_aipify_v1_quarantine q
where a.id = q.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  q.id,
  'article_updated',
  'Quarantined from public_aipify live publish pending ownership/audience fix.',
  jsonb_build_object(
    'quarantine_reason', q.quarantine_reason,
    'slug', q.slug,
    'pack', 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1',
    'heal', 'live_publish_public_aipify_v1_quarantine',
    'prior_workflow', b.workflow_status
  ),
  now()
from public._aipify_kc_live_publish_public_aipify_v1_quarantine q
join public._aipify_kc_live_publish_public_aipify_v1_backup b on b.id = q.id;

-- Publish only reviewed set (backup minus quarantine)
update public.knowledge_evolution_articles a
set
  workflow_status = 'published',
  published_at = coalesce(a.published_at, now()),
  updated_at = now()
from public._aipify_kc_live_publish_public_aipify_v1_backup b
where a.id = b.id
  and not exists (
    select 1
    from public._aipify_kc_live_publish_public_aipify_v1_quarantine q
    where q.id = b.id
  );

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'publication_completed',
  'Controlled live publication for public_aipify audience (P0 reviewed set).',
  jsonb_build_object(
    'prior_workflow', b.workflow_status,
    'next_workflow', 'published',
    'pack', 'YES_KC_LIVE_PUBLISH_PUBLIC_AIPIFY_V1',
    'heal', 'live_publish_public_aipify_v1',
    'reviewed_set', true
  ),
  now()
from public._aipify_kc_live_publish_public_aipify_v1_backup b
where not exists (
  select 1
  from public._aipify_kc_live_publish_public_aipify_v1_quarantine q
  where q.id = b.id
);

commit;
