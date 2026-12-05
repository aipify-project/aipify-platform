-- Production ONLY — Knowledge article action_keys / navigation refs V1
-- Token: YES_PRODUCTION_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_QBCQOIX
-- Environment: qbcqoixhrvhnuwphefvw ONLY after Staging PASS
-- Prerequisite: YES_STAGING_KNOWLEDGE_ARTICLE_ACTION_KEYS_V1_AUEDUGIH STAGING_PASS
-- Additive: action_keys text[] on knowledge_evolution_articles
-- Extends import_platform_knowledge_draft + _kel278_build_article_row projection
-- Does NOT mutate existing draft content bodies/audiences/categories.
-- Does NOT enable bulk publication. Does NOT touch UnoNight FAQ.
-- Preserve Production baseline 705 FAQ + 100 articles (805 drafts).

begin;

alter table public.knowledge_evolution_articles
  add column if not exists action_keys text[] not null default '{}'::text[];

-- Persist optional action_keys on CSV draft import without changing identity/dedupe rules.
CREATE OR REPLACE FUNCTION public.import_platform_knowledge_draft(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_kind text := lower(coalesce(p_payload->>'kind', 'faq'));
  v_external text := lower(trim(coalesce(p_payload->>'external_id', '')));
  v_locale text := lower(trim(coalesce(p_payload->>'locale', '')));
  v_category text := lower(trim(coalesce(p_payload->>'category_key', '')));
  v_sub text := nullif(lower(trim(coalesce(p_payload->>'subcategory_key', ''))), '');
  v_title text := trim(coalesce(p_payload->>'title', p_payload->>'question', ''));
  v_body text := trim(coalesce(p_payload->>'body', p_payload->>'answer', ''));
  v_audiences text[] := coalesce(
    (select array_agg(distinct lower(trim(x))) filter (where lower(trim(x)) <> '')
     from jsonb_array_elements_text(coalesce(p_payload->'audience_keys', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_products text[] := coalesce(
    (select array_agg(distinct lower(trim(x))) filter (where lower(trim(x)) <> '')
     from jsonb_array_elements_text(coalesce(p_payload->'product_keys', p_payload->'product_refs', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_panels text[] := coalesce(
    (select array_agg(distinct lower(trim(x))) filter (where lower(trim(x)) <> '')
     from jsonb_array_elements_text(coalesce(p_payload->'panel_keys', p_payload->'panel_refs', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_action_keys text[] := coalesce(
    (select array_agg(distinct trim(x)) filter (where trim(x) <> '')
     from jsonb_array_elements_text(coalesce(p_payload->'action_keys', '[]'::jsonb)) as t(x)),
    '{}'::text[]
  );
  v_canonical text := nullif(trim(coalesce(p_payload->>'canonical_url', '')), '');
  v_source_ref text := nullif(trim(coalesce(p_payload->>'source_ref', '')), '');
  v_source_hash text := nullif(trim(coalesce(p_payload->>'source_content_hash', '')), '');
  v_slug text;
  v_id uuid;
  v_existing uuid;
begin
  perform public._pkci_require_platform_admin();

  if v_kind not in ('faq', 'article') then
    raise exception 'invalid_kind';
  end if;
  if v_external = '' or v_locale = '' or v_category = '' or v_title = '' or v_body = '' then
    raise exception 'required_fields_missing';
  end if;
  if cardinality(v_audiences) = 0 then
    raise exception 'audience_keys_required';
  end if;
  if v_locale !~* '^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$' then
    raise exception 'invalid_locale_format';
  end if;

  if not exists (
    select 1 from public.platform_knowledge_categories
    where category_key = v_category and parent_key is null and archived_at is null
  ) then
    raise exception 'unknown_category';
  end if;
  if v_sub is not null and not exists (
    select 1 from public.platform_knowledge_categories
    where category_key = v_sub and parent_key = v_category and archived_at is null
  ) then
    raise exception 'unknown_subcategory';
  end if;

  select id into v_existing
  from public.knowledge_evolution_articles
  where lower(external_id) = v_external
    and lower(locale) = v_locale
    and workflow_status is distinct from 'archived'
  limit 1;

  if v_existing is not null then
    return jsonb_build_object(
      'ok', false,
      'code', 'duplicate_external_locale',
      'article_id', v_existing,
      'external_id', v_external,
      'locale', v_locale,
      'workflow_status', (
        select workflow_status from public.knowledge_evolution_articles where id = v_existing
      )
    );
  end if;

  v_slug := left(
    regexp_replace(
      lower(format('pkcsv-%s-%s-%s', v_kind, v_external, v_locale)),
      '[^a-z0-9._-]+', '-', 'g'
    ),
    180
  );

  insert into public.knowledge_evolution_articles (
    title, slug, source, workflow_status, owner, summary,
    external_id, category_key, subcategory_key, locale, ownership_scope, audiences,
    product_refs, panel_refs, visibility_purposes, canonical_url, source_ref, source_content_hash,
    action_keys
  ) values (
    v_title,
    v_slug,
    case when v_kind = 'faq' then 'faq_update' else 'internal_documentation' end,
    'draft',
    'aipify_internal',
    v_body,
    v_external,
    v_category,
    v_sub,
    v_locale,
    'aipify_internal',
    v_audiences,
    v_products,
    v_panels,
    array['faq_display']::text[],
    v_canonical,
    v_source_ref,
    coalesce(v_source_hash, md5(v_title || E'\n' || v_body)),
    v_action_keys
  )
  returning id into v_id;

  insert into public.knowledge_evolution_localizations (article_id, locale, translation_status)
  values (v_id, v_locale, 'complete')
  on conflict (article_id, locale) do update
  set translation_status = excluded.translation_status,
      updated_at = now();

  return jsonb_build_object(
    'ok', true,
    'article_id', v_id,
    'external_id', v_external,
    'locale', v_locale,
    'category_key', v_category,
    'subcategory_key', v_sub,
    'audiences', to_jsonb(v_audiences),
    'action_keys', to_jsonb(v_action_keys),
    'ownership_scope', 'aipify_internal',
    'workflow_status', 'draft'
  );
end;
$function$;

revoke all on function public.import_platform_knowledge_draft(jsonb) from public, anon;
grant execute on function public.import_platform_knowledge_draft(jsonb) to authenticated;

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
    'action_keys', to_jsonb(coalesce(p_article.action_keys, '{}'::text[])),
    'program_scope', p_article.program_scope,
    'audience_classification_status', p_article.audience_classification_status,
    'external_id', p_article.external_id,
    'locale', p_article.locale,
    'category_key', p_article.category_key,
    'subcategory_key', p_article.subcategory_key,
    'ownership_scope', coalesce(p_article.ownership_scope, 'aipify_internal'),
    'canonical_url', p_article.canonical_url,
    'source_ref', p_article.source_ref,
    'source_content_hash', p_article.source_content_hash,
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
