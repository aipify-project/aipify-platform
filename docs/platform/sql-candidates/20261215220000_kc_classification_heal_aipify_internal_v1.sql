-- AIPIFY KC P0 — Classification heal (aipify_internal only)
-- Token: YES_KC_CLASSIFICATION_HEAL_AIPIFY_INTERNAL_V1
-- env: qbcqoixhrvhnuwphefvw
-- Preserve: all article IDs, bodies, translations, audiences, purposes, workflow_status.
-- Forbidden: deletes, customer install mutation, Website Kompis frozen chain.

begin;

create table if not exists public._aipify_kc_classification_heal_v1_backup (
  id uuid primary key,
  audience_classification_status text not null,
  audiences text[] not null,
  visibility_purposes text[] not null,
  workflow_status text not null,
  ownership_scope text,
  prior_updated_at timestamptz,
  backed_up_at timestamptz not null default now()
);

delete from public._aipify_kc_classification_heal_v1_backup;

insert into public._aipify_kc_classification_heal_v1_backup (
  id, audience_classification_status, audiences, visibility_purposes,
  workflow_status, ownership_scope, prior_updated_at
)
select
  id,
  audience_classification_status,
  coalesce(audiences, '{}'::text[]),
  coalesce(visibility_purposes, '{}'::text[]),
  workflow_status,
  ownership_scope,
  updated_at
from public.knowledge_evolution_articles
where ownership_scope = 'aipify_internal'
  and audience_classification_status = 'pending_classification'
  and cardinality(coalesce(audiences, '{}'::text[])) > 0;

update public.knowledge_evolution_articles a
set
  audience_classification_status = 'classified',
  updated_at = now()
from public._aipify_kc_classification_heal_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'article_updated',
  'Audience classification confirmed for existing non-empty audiences (P0 heal).',
  jsonb_build_object(
    'prior_status', b.audience_classification_status,
    'next_status', 'classified',
    'pack', 'YES_KC_CLASSIFICATION_HEAL_AIPIFY_INTERNAL_V1',
    'heal', 'classification_heal_v1'
  ),
  now()
from public._aipify_kc_classification_heal_v1_backup b;

commit;
