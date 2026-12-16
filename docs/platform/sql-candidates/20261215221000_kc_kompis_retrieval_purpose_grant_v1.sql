-- AIPIFY KC P0 — Grant kompis_retrieval purpose (aipify_internal, faq_display present)
-- Token: YES_KC_KOMPIS_RETRIEVAL_PURPOSE_GRANT_V1
-- Does NOT publish. Does NOT touch Website Kompis frozen chain.
-- Preserve all article content and translations.

begin;

create table if not exists public._aipify_kc_kompis_purpose_grant_v1_backup (
  id uuid primary key,
  visibility_purposes text[] not null,
  prior_updated_at timestamptz,
  backed_up_at timestamptz not null default now()
);

delete from public._aipify_kc_kompis_purpose_grant_v1_backup;

insert into public._aipify_kc_kompis_purpose_grant_v1_backup (
  id, visibility_purposes, prior_updated_at
)
select
  id,
  coalesce(visibility_purposes, '{}'::text[]),
  updated_at
from public.knowledge_evolution_articles
where ownership_scope = 'aipify_internal'
  and 'faq_display' = any(coalesce(visibility_purposes, '{}'::text[]))
  and not ('kompis_retrieval' = any(coalesce(visibility_purposes, '{}'::text[])));

update public.knowledge_evolution_articles a
set
  visibility_purposes = (
    select coalesce(array_agg(x), '{}'::text[])
    from (
      select distinct unnest(
        coalesce(a.visibility_purposes, '{}'::text[]) || array['kompis_retrieval']::text[]
      ) as x
    ) s
  ),
  updated_at = now()
from public._aipify_kc_kompis_purpose_grant_v1_backup b
where a.id = b.id;

insert into public.knowledge_evolution_audit_logs (
  article_id, event_type, summary, context, created_at
)
select
  b.id,
  'article_updated',
  'Added kompis_retrieval visibility purpose alongside existing faq_display.',
  jsonb_build_object(
    'prior_purposes', to_jsonb(b.visibility_purposes),
    'pack', 'YES_KC_KOMPIS_RETRIEVAL_PURPOSE_GRANT_V1',
    'heal', 'kompis_purpose_grant_v1'
  ),
  now()
from public._aipify_kc_kompis_purpose_grant_v1_backup b;

commit;
