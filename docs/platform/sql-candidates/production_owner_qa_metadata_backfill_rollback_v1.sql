-- Production rollback — undo five-draft metadata backfill + metadata projection
-- Token: YES_PRODUCTION_KNOWLEDGE_OWNER_QA_METADATA_BACKFILL_V1_QBCQOIX
-- Environment: qbcqoixhrvhnuwphefvw ONLY
-- Restores observed pre-backfill NULL metadata on the five owner QA drafts.
-- Restores _kel278_build_article_row without external_id/locale/category/subcategory/ownership_scope.
-- Does not delete the five drafts. Does not touch FAQ 6451.

begin;

update public.knowledge_evolution_articles set
  external_id = null,
  locale = null,
  category_key = null,
  subcategory_key = null
where slug in (
  'pkcsv-faq-owner-qa-install-no-no',
  'pkcsv-faq-owner-qa-subscription-en-en',
  'pkcsv-faq-owner-qa-team-sv-sv',
  'pkcsv-faq-owner-qa-support-da-da',
  'pkcsv-faq-owner-qa-onboarding-pl-pl'
)
  and workflow_status = 'draft';

create or replace function public._kel278_build_article_row(p_article public.knowledge_evolution_articles)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_localizations jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'locale', l.locale,
    'translation_status', l.translation_status,
    'updated_at', l.updated_at
  ) order by l.locale), '[]'::jsonb)
  into v_localizations
  from public.knowledge_evolution_localizations l
  where l.article_id = p_article.id;

  return jsonb_build_object(
    'id', p_article.id,
    'title', p_article.title,
    'slug', p_article.slug,
    'source', p_article.source,
    'workflow_status', p_article.workflow_status,
    'health_status', p_article.health_status,
    'health_score', p_article.health_score,
    'usage_frequency', p_article.usage_frequency,
    'helpfulness_rating', p_article.helpfulness_rating,
    'resolution_effectiveness', p_article.resolution_effectiveness,
    'freshness_score', p_article.freshness_score,
    'feedback_sentiment', p_article.feedback_sentiment,
    'owner', p_article.owner,
    'summary', p_article.summary,
    'audiences', to_jsonb(coalesce(p_article.audiences, '{}'::text[])),
    'visibility_purposes', to_jsonb(coalesce(p_article.visibility_purposes, '{}'::text[])),
    'product_refs', to_jsonb(coalesce(p_article.product_refs, '{}'::text[])),
    'panel_refs', to_jsonb(coalesce(p_article.panel_refs, '{}'::text[])),
    'program_scope', p_article.program_scope,
    'audience_classification_status', p_article.audience_classification_status,
    'localizations', v_localizations,
    'created_at', p_article.created_at,
    'updated_at', p_article.updated_at,
    'published_at', p_article.published_at
  );
end;
$$;

revoke all on function public._kel278_build_article_row(public.knowledge_evolution_articles) from public, anon;
grant execute on function public._kel278_build_article_row(public.knowledge_evolution_articles) to authenticated;

commit;
