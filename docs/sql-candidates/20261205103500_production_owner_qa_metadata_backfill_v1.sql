-- Production candidate — project metadata + backfill five owner QA drafts
-- Token: YES_PRODUCTION_KNOWLEDGE_OWNER_QA_METADATA_BACKFILL_V1_QBCQOIX
-- Environment: qbcqoixhrvhnuwphefvw ONLY after Staging projection PASS
-- Preserves all five owner QA draft rows (no delete). Preserves FAQ 6451.
-- Removes phantom pending localizations for non-variant locales on those five rows.
-- Requires separate exact owner YES. Do not apply with code merge.

begin;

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
    'external_id', p_article.external_id,
    'locale', p_article.locale,
    'category_key', p_article.category_key,
    'subcategory_key', p_article.subcategory_key,
    'ownership_scope', coalesce(p_article.ownership_scope, 'aipify_internal'),
    'localizations', v_localizations,
    'created_at', p_article.created_at,
    'updated_at', p_article.updated_at,
    'published_at', p_article.published_at
  );
end;
$$;

-- Exact owner QA draft metadata (preserve rows; fill null Core columns)
update public.knowledge_evolution_articles set
  external_id = 'owner-qa-install-no',
  locale = 'no',
  category_key = 'install',
  subcategory_key = 'wordpress',
  ownership_scope = 'aipify_internal'
where slug = 'pkcsv-faq-owner-qa-install-no-no' and workflow_status = 'draft';

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-subscription-en',
  locale = 'en',
  category_key = 'subscription',
  subcategory_key = 'plans',
  ownership_scope = 'aipify_internal'
where slug = 'pkcsv-faq-owner-qa-subscription-en-en' and workflow_status = 'draft';

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-team-sv',
  locale = 'sv',
  category_key = 'team',
  subcategory_key = 'roles',
  ownership_scope = 'aipify_internal'
where slug = 'pkcsv-faq-owner-qa-team-sv-sv' and workflow_status = 'draft';

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-support-da',
  locale = 'da',
  category_key = 'support',
  subcategory_key = 'tickets',
  ownership_scope = 'aipify_internal'
where slug = 'pkcsv-faq-owner-qa-support-da-da' and workflow_status = 'draft';

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-onboarding-pl',
  locale = 'pl',
  category_key = 'onboarding',
  subcategory_key = 'first-login',
  ownership_scope = 'aipify_internal'
where slug = 'pkcsv-faq-owner-qa-onboarding-pl-pl' and workflow_status = 'draft';

-- Remove phantom pending localizations for non-variant locales on owner QA drafts
delete from public.knowledge_evolution_localizations l
using public.knowledge_evolution_articles a
where l.article_id = a.id
  and a.slug like 'pkcsv-faq-owner-qa-%'
  and a.locale is not null
  and l.locale is distinct from a.locale;

insert into public.knowledge_evolution_localizations (article_id, locale, translation_status)
select a.id, a.locale, 'complete'
from public.knowledge_evolution_articles a
where a.slug like 'pkcsv-faq-owner-qa-%'
  and a.locale is not null
on conflict (article_id, locale) do update
set translation_status = 'complete',
    updated_at = now();

revoke all on function public._kel278_build_article_row(public.knowledge_evolution_articles) from public, anon;
grant execute on function public._kel278_build_article_row(public.knowledge_evolution_articles) to authenticated;

commit;
