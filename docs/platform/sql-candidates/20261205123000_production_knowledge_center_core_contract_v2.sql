-- Production consolidated Knowledge Center Core contract V2 (105-draft population)
-- Token: YES_PRODUCTION_KNOWLEDGE_CENTER_CORE_CONTRACT_V2_QBCQOIX
-- Environment: qbcqoixhrvhnuwphefvw ONLY after Staging remaining PASS
-- Verified RO: 100 aipify-app-v1-001..100 already match CSV metadata (projection-only).
-- Verified RO: 5 pkcsv-faq-owner-qa-% need NULL metadata backfill only (audiences already correct).
-- Does NOT mutate aipify-app-v1-* content/audiences/categories.
-- Preserves all 105 drafts + any UnoNight FAQ outside this table scope.

begin;

alter table public.knowledge_evolution_articles
  add column if not exists canonical_url text,
  add column if not exists source_ref text,
  add column if not exists source_content_hash text;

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
  -- Enablement is Agent 3 / APP registry responsibility; SQL rejects only malformed tags.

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
    product_refs, panel_refs, visibility_purposes, canonical_url, source_ref, source_content_hash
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
    coalesce(v_source_hash, md5(v_title || E'\n' || v_body))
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
    'ownership_scope', 'aipify_internal',
    'workflow_status', 'draft'
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_knowledge_evolution_action(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_action text;
  v_article_id uuid;
  v_id uuid;
  v_score integer;
  v_audiences text[];
  v_visibility text[];
  v_product_refs text[];
  v_panel_refs text[];
  v_locales text[];
  v_program_scope text;
  v_next_status text;
  v_row public.knowledge_evolution_articles%rowtype;
  v_updated int;
  v_next_audiences text[];
  v_next_visibility text[];
  v_next_products text[];
  v_next_panels text[];
  v_next_program text;
  v_security_changed boolean;
begin
  perform public._kel278_require_platform_admin();

  v_action := p_payload->>'action';
  v_article_id := nullif(p_payload->>'article_id', '')::uuid;
  v_id := nullif(p_payload->>'id', '')::uuid;

  v_audiences := public._kel278_jsonb_text_array_or_null(p_payload, 'audiences');
  v_visibility := public._kel278_jsonb_text_array_or_null(p_payload, 'visibility_purposes');
  v_product_refs := public._kel278_jsonb_text_array_or_null(p_payload, 'product_refs');
  v_panel_refs := public._kel278_jsonb_text_array_or_null(p_payload, 'panel_refs');
  v_locales := public._kel278_jsonb_text_array_or_null(p_payload, 'locales');

  case v_action
    when 'create_article' then
      if v_locales is null or cardinality(v_locales) = 0 then
        raise exception 'locales required from authoritative locale registry (server-supplied)';
      end if;

      v_program_scope := case
        when p_payload ? 'program_scope' then nullif(p_payload->>'program_scope', '')
        else null
      end;

      -- merchant_sales_partner audience always requires program_scope (never global).
      if 'merchant_sales_partner' = any(coalesce(v_audiences, '{}'::text[]))
         and v_program_scope is null then
        raise exception 'merchant_sales_partner knowledge requires program_scope';
      end if;

      v_score := public._kel278_compute_health_score(10, 3, 3, 80, 3);
      insert into public.knowledge_evolution_articles (
        title, slug, source, workflow_status, health_score, health_status, owner, summary,
        audiences, visibility_purposes, product_refs, panel_refs, program_scope,
        audience_classification_status,
        external_id, locale, category_key, subcategory_key, ownership_scope,
        canonical_url, source_ref, source_content_hash
      ) values (
        coalesce(p_payload->>'title', 'New article'),
        coalesce(p_payload->>'slug', 'new-article'),
        coalesce(p_payload->>'source', 'internal_documentation'),
        'draft',
        v_score,
        public._kel278_health_status(v_score),
        coalesce(p_payload->>'owner', ''),
        coalesce(p_payload->>'summary', ''),
        coalesce(v_audiences, '{}'::text[]),
        coalesce(v_visibility, '{}'::text[]),
        coalesce(v_product_refs, '{}'::text[]),
        coalesce(v_panel_refs, '{}'::text[]),
        v_program_scope,
        case
          when cardinality(coalesce(v_audiences, '{}'::text[])) > 0 then 'classified'
          else 'pending_classification'
        end,
        nullif(lower(trim(coalesce(p_payload->>'external_id', ''))), ''),
        nullif(lower(trim(coalesce(p_payload->>'locale', ''))), ''),
        nullif(lower(trim(coalesce(p_payload->>'category_key', ''))), ''),
        nullif(lower(trim(coalesce(p_payload->>'subcategory_key', ''))), ''),
        coalesce(nullif(p_payload->>'ownership_scope', ''), 'aipify_internal'),
        nullif(trim(coalesce(p_payload->>'canonical_url', '')), ''),
        nullif(trim(coalesce(p_payload->>'source_ref', '')), ''),
        nullif(trim(coalesce(p_payload->>'source_content_hash', '')), '')
      )
      returning id into v_article_id;

      insert into public.knowledge_evolution_localizations (article_id, locale, translation_status)
      select v_article_id, loc, 'pending'
      from unnest(v_locales) as loc
      on conflict (article_id, locale) do nothing;

      perform public._kel278_log_audit(v_article_id, 'article_created', 'Knowledge article created.', p_payload);

    when 'update_article_audiences' then
      perform public._kel278_require_article_id(v_article_id);

      select * into v_row
      from public.knowledge_evolution_articles
      where id = v_article_id
      for update;

      if not found then
        raise exception 'Article not found';
      end if;

      -- Resolve next values (omit = keep existing).
      v_next_audiences := case when v_audiences is null then v_row.audiences else v_audiences end;
      v_next_visibility := case when v_visibility is null then v_row.visibility_purposes else v_visibility end;
      v_next_products := case when v_product_refs is null then v_row.product_refs else v_product_refs end;
      v_next_panels := case when v_panel_refs is null then v_row.panel_refs else v_panel_refs end;
      v_next_program := case
        when p_payload ? 'program_scope' then nullif(p_payload->>'program_scope', '')
        else v_row.program_scope
      end;

      -- Merchant/program scoped knowledge cannot become global by clearing program_scope.
      if v_row.program_scope is not null and v_next_program is null then
        raise exception 'Cannot clear program_scope on scoped knowledge';
      end if;

      -- merchant_sales_partner audience always requires program_scope (never global).
      if 'merchant_sales_partner' = any(coalesce(v_next_audiences, '{}'::text[]))
         and v_next_program is null then
        raise exception 'merchant_sales_partner knowledge requires program_scope';
      end if;

      v_security_changed :=
        coalesce(v_next_audiences, '{}'::text[]) is distinct from coalesce(v_row.audiences, '{}'::text[])
        or coalesce(v_next_visibility, '{}'::text[]) is distinct from coalesce(v_row.visibility_purposes, '{}'::text[])
        or coalesce(v_next_products, '{}'::text[]) is distinct from coalesce(v_row.product_refs, '{}'::text[])
        or coalesce(v_next_panels, '{}'::text[]) is distinct from coalesce(v_row.panel_refs, '{}'::text[])
        or v_next_program is distinct from v_row.program_scope;

      update public.knowledge_evolution_articles set
        audiences = v_next_audiences,
        visibility_purposes = v_next_visibility,
        product_refs = v_next_products,
        panel_refs = v_next_panels,
        program_scope = v_next_program,
        audience_classification_status = case
          when cardinality(coalesce(v_next_audiences, '{}'::text[])) > 0 then 'classified'
          else 'pending_classification'
        end,
        workflow_status = case
          when v_row.workflow_status = 'published' and v_security_changed then 'review_required'
          else workflow_status
        end,
        published_at = case
          when v_row.workflow_status = 'published' and v_security_changed then null
          else published_at
        end,
        updated_at = now()
      where id = v_article_id;

      get diagnostics v_updated = row_count;
      if v_updated <> 1 then
        raise exception 'Article audience update failed';
      end if;

      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        'Article audience scope updated.', p_payload
      );

    when 'update_workflow_status' then
      perform public._kel278_require_article_id(v_article_id);
      v_next_status := p_payload->>'workflow_status';
      if v_next_status is null then
        raise exception 'workflow_status required';
      end if;
      if v_next_status = 'published' then
        perform public._kel278_assert_publishable(v_article_id);
      end if;

      update public.knowledge_evolution_articles set
        workflow_status = v_next_status,
        updated_at = now(),
        published_at = case
          when v_next_status = 'published' then now()
          else published_at
        end
      where id = v_article_id;

      get diagnostics v_updated = row_count;
      if v_updated <> 1 then
        raise exception 'Article not found';
      end if;

      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        coalesce(p_payload->>'summary', 'Article workflow status updated.'), p_payload
      );

    when 'approve_article' then
      perform public._kel278_require_article_id(v_article_id);
      update public.knowledge_evolution_articles set
        workflow_status = 'approved',
        updated_at = now()
      where id = v_article_id;
      get diagnostics v_updated = row_count;
      if v_updated <> 1 then
        raise exception 'Article not found';
      end if;
      perform public._kel278_log_audit(
        v_article_id, 'approval_completed',
        coalesce(p_payload->>'summary', format('Article approved by %s.', coalesce(p_payload->>'approval_role', 'knowledge_admin'))),
        p_payload
      );

    when 'publish_article' then
      perform public._kel278_require_article_id(v_article_id);
      perform public._kel278_assert_publishable(v_article_id);
      update public.knowledge_evolution_articles set
        workflow_status = 'published',
        published_at = now(),
        updated_at = now()
      where id = v_article_id;
      get diagnostics v_updated = row_count;
      if v_updated <> 1 then
        raise exception 'Article not found';
      end if;
      perform public._kel278_log_audit(
        v_article_id, 'publication_completed',
        coalesce(p_payload->>'summary', 'Article published.'), p_payload
      );

    when 'update_article_metadata' then
      perform public._kel278_require_article_id(v_article_id);
      select * into v_row from public.knowledge_evolution_articles where id = v_article_id;
      if not found then
        raise exception 'article not found';
      end if;
      update public.knowledge_evolution_articles set
        category_key = case when p_payload ? 'category_key'
          then nullif(lower(trim(coalesce(p_payload->>'category_key', ''))), '')
          else category_key end,
        subcategory_key = case when p_payload ? 'subcategory_key'
          then nullif(lower(trim(coalesce(p_payload->>'subcategory_key', ''))), '')
          else subcategory_key end,
        product_refs = coalesce(v_product_refs, product_refs),
        panel_refs = coalesce(v_panel_refs, panel_refs),
        canonical_url = case when p_payload ? 'canonical_url'
          then nullif(trim(coalesce(p_payload->>'canonical_url', '')), '')
          else canonical_url end,
        source_ref = case when p_payload ? 'source_ref'
          then nullif(trim(coalesce(p_payload->>'source_ref', '')), '')
          else source_ref end,
        source_content_hash = case when p_payload ? 'source_content_hash'
          then nullif(trim(coalesce(p_payload->>'source_content_hash', '')), '')
          else source_content_hash end,
        title = coalesce(nullif(p_payload->>'title', ''), title),
        summary = coalesce(nullif(p_payload->>'summary', ''), summary),
        updated_at = now()
      where id = v_article_id;
      perform public._kel278_log_audit(v_article_id, 'article_metadata_updated', 'Knowledge article metadata updated.', p_payload);

    when 'archive_article' then
      perform public._kel278_require_article_id(v_article_id);
      update public.knowledge_evolution_articles set
        workflow_status = 'archived',
        updated_at = now()
      where id = v_article_id;
      get diagnostics v_updated = row_count;
      if v_updated <> 1 then
        raise exception 'Article not found';
      end if;
      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        'Article archived.', p_payload
      );

    when 'accept_recommendation' then
      if v_id is null then raise exception 'id required'; end if;
      update public.knowledge_evolution_recommendations set status = 'accepted' where id = v_id;
      get diagnostics v_updated = row_count;
      if v_updated <> 1 then raise exception 'Recommendation not found'; end if;
      perform public._kel278_log_audit(
        v_article_id, 'recommendation_accepted',
        coalesce(p_payload->>'summary', 'Knowledge recommendation accepted.'), p_payload
      );

    when 'decline_recommendation' then
      if v_id is null then raise exception 'id required'; end if;
      update public.knowledge_evolution_recommendations set status = 'declined' where id = v_id;
      get diagnostics v_updated = row_count;
      if v_updated <> 1 then raise exception 'Recommendation not found'; end if;
      perform public._kel278_log_audit(
        v_article_id, 'recommendation_declined',
        coalesce(p_payload->>'summary', 'Knowledge recommendation declined.'), p_payload
      );

    when 'resolve_gap' then
      if v_id is null then raise exception 'id required'; end if;
      update public.knowledge_evolution_gaps set resolved = true where id = v_id;
      get diagnostics v_updated = row_count;
      if v_updated <> 1 then raise exception 'Gap not found'; end if;
      perform public._kel278_log_audit(
        null, 'gap_resolved',
        coalesce(p_payload->>'summary', 'Knowledge gap marked resolved.'), p_payload
      );

    when 'accept_suggestion' then
      if v_id is null then raise exception 'id required'; end if;
      update public.knowledge_evolution_suggestions set status = 'accepted' where id = v_id;
      get diagnostics v_updated = row_count;
      if v_updated <> 1 then raise exception 'Suggestion not found'; end if;
      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        'Knowledge improvement suggestion accepted.', p_payload
      );

    else
      raise exception 'Invalid action';
  end case;

  return public.get_knowledge_evolution_center(coalesce(p_payload->'filters', '{}'::jsonb));
end;
$function$;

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


-- Only the five owner-QA drafts require metadata recovery (100 aipify-app-v1-* already match CSV).
-- Do not overwrite aipify-app-v1-* rows. Preserve audiences/content/draft/ownership.
update public.knowledge_evolution_articles set
  external_id = 'owner-qa-install-no',
  locale = 'no',
  category_key = 'install',
  subcategory_key = 'wordpress',
  ownership_scope = coalesce(ownership_scope, 'aipify_internal')
where slug = 'pkcsv-faq-owner-qa-install-no-no'
  and workflow_status = 'draft'
  and external_id is null
  and category_key is null;

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-subscription-en',
  locale = 'en',
  category_key = 'subscription',
  subcategory_key = 'plans',
  ownership_scope = coalesce(ownership_scope, 'aipify_internal')
where slug = 'pkcsv-faq-owner-qa-subscription-en-en'
  and workflow_status = 'draft'
  and external_id is null
  and category_key is null;

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-team-sv',
  locale = 'sv',
  category_key = 'team',
  subcategory_key = 'roles',
  ownership_scope = coalesce(ownership_scope, 'aipify_internal')
where slug = 'pkcsv-faq-owner-qa-team-sv-sv'
  and workflow_status = 'draft'
  and external_id is null
  and category_key is null;

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-support-da',
  locale = 'da',
  category_key = 'support',
  subcategory_key = 'tickets',
  ownership_scope = coalesce(ownership_scope, 'aipify_internal')
where slug = 'pkcsv-faq-owner-qa-support-da-da'
  and workflow_status = 'draft'
  and external_id is null
  and category_key is null;

update public.knowledge_evolution_articles set
  external_id = 'owner-qa-onboarding-pl',
  locale = 'pl',
  category_key = 'onboarding',
  subcategory_key = 'first-login',
  ownership_scope = coalesce(ownership_scope, 'aipify_internal')
where slug = 'pkcsv-faq-owner-qa-onboarding-pl-pl'
  and workflow_status = 'draft'
  and external_id is null
  and category_key is null;

-- Phantom localization cleanup only for the five owner-QA drafts after locale filled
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


commit;
