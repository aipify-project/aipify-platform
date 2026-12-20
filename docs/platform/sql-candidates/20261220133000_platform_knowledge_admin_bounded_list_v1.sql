-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_AGENT_3_KNOWLEDGE_CENTER_FINAL_FUNCTIONAL_CLOSURE_V4
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production only after Staging PASS
-- Purpose: Bounded FAQ/article admin list + compact action ack so Knowledge Center
--          does not return the full ~10MB catalog on every list or write.
-- Does NOT: publish owner catalog, seed fixtures, call models, widen RLS.
-- Depends on: get_knowledge_evolution_center, record_knowledge_evolution_action,
--             _kel278_require_platform_admin, _kel278_build_article_row.
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

create or replace function public._kc_admin_article_kind(p_article public.knowledge_evolution_articles)
returns text
language sql
immutable
as $$
  select case
    when p_article.slug like 'pkcsv-faq-%'
      or coalesce(p_article.external_id, '') like 'aipify-academy-faq-%' then 'faq'
    when p_article.slug like 'pkcsv-article-%'
      or coalesce(p_article.external_id, '') like 'aipify-academy-articles-%' then 'article'
    when p_article.source = 'faq_update' then 'faq'
    else 'article'
  end;
$$;

create or replace function public._kc_admin_article_locale(p_article public.knowledge_evolution_articles)
returns text
language sql
immutable
as $$
  select coalesce(
    nullif(lower(trim(p_article.locale)), ''),
    nullif(lower(substring(p_article.slug from '-([a-z]{2})$')), '')
  );
$$;

create or replace function public.list_platform_knowledge_admin_articles(
  p_kind text,
  p_filters jsonb default '{}'::jsonb,
  p_limit integer default 12,
  p_offset integer default 0,
  p_ids_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kind text := lower(coalesce(p_kind, ''));
  v_locale text := nullif(p_filters->>'locale', 'all');
  v_category text := nullif(p_filters->>'categoryKey', 'all');
  v_subcategory text := nullif(p_filters->>'subcategoryKey', 'all');
  v_product text := nullif(p_filters->>'productKey', 'all');
  v_panel text := nullif(p_filters->>'panelKey', 'all');
  v_audience text := nullif(p_filters->>'audience', 'all');
  v_status text := nullif(p_filters->>'workflowStatus', 'all');
  v_query text := lower(trim(coalesce(p_filters->>'query', '')));
  v_article_ids uuid[] := '{}'::uuid[];
  v_limit integer := greatest(1, least(coalesce(p_limit, 12), 50));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_kind_count integer := 0;
  v_matching_count integer := 0;
  v_ids uuid[] := '{}'::uuid[];
  v_page_ids uuid[] := '{}'::uuid[];
  v_articles jsonb := '[]'::jsonb;
  v_locale_counts jsonb := '{}'::jsonb;
  v_category_counts jsonb := '{}'::jsonb;
begin
  perform public._kel278_require_platform_admin();
  if v_kind not in ('faq', 'article') then
    raise exception 'invalid kind';
  end if;

  if jsonb_typeof(p_filters->'articleIds') = 'array' then
    select coalesce(array_agg(value::uuid), '{}'::uuid[])
    into v_article_ids
    from jsonb_array_elements_text(p_filters->'articleIds') as value
    where value ~* '^[0-9a-f-]{36}$';
  end if;

  select coalesce(array_agg(a.id order by a.health_score desc, a.id), '{}'::uuid[])
  into v_ids
  from public.knowledge_evolution_articles a
  where public._kc_admin_article_kind(a) = v_kind;

  v_kind_count := coalesce(array_length(v_ids, 1), 0);

  select coalesce(array_agg(a.id order by a.health_score desc, a.id), '{}'::uuid[])
  into v_ids
  from public.knowledge_evolution_articles a
  where public._kc_admin_article_kind(a) = v_kind
    and (cardinality(v_article_ids) = 0 or a.id = any(v_article_ids))
    and (v_status is null or a.workflow_status = v_status)
    and (v_category is null or coalesce(a.category_key, '') = v_category)
    and (v_subcategory is null or coalesce(a.subcategory_key, '') = v_subcategory)
    and (v_product is null or v_product = any(coalesce(a.product_refs, '{}'::text[])))
    and (v_panel is null or v_panel = any(coalesce(a.panel_refs, '{}'::text[])))
    and (v_audience is null or v_audience = any(coalesce(a.audiences, '{}'::text[])))
    and (v_locale is null or public._kc_admin_article_locale(a) = v_locale)
    and (
      v_query = ''
      or lower(a.title) like '%' || v_query || '%'
      or lower(coalesce(a.summary, '')) like '%' || v_query || '%'
      or lower(a.slug) like '%' || v_query || '%'
      or lower(coalesce(a.external_id, '')) like '%' || v_query || '%'
    );

  v_matching_count := coalesce(array_length(v_ids, 1), 0);

  select coalesce(jsonb_object_agg(locale, n), '{}'::jsonb)
  into v_locale_counts
  from (
    select coalesce(public._kc_admin_article_locale(a), 'unknown') as locale, count(*)::int as n
    from public.knowledge_evolution_articles a
    where public._kc_admin_article_kind(a) = v_kind
    group by 1
  ) loc;

  select coalesce(jsonb_object_agg(category_key, n), '{}'::jsonb)
  into v_category_counts
  from (
    select coalesce(nullif(a.category_key, ''), '__unassigned__') as category_key, count(*)::int as n
    from public.knowledge_evolution_articles a
    where public._kc_admin_article_kind(a) = v_kind
    group by 1
  ) cat;

  if not p_ids_only and v_matching_count > 0 then
    v_page_ids := v_ids[v_offset + 1 : least(v_matching_count, v_offset + v_limit)];
    select coalesce(jsonb_agg(public._kel278_build_article_row(a) order by a.health_score desc, a.id), '[]'::jsonb)
    into v_articles
    from public.knowledge_evolution_articles a
    where a.id = any(v_page_ids);
  end if;

  return jsonb_build_object(
    'articles', v_articles,
    'matchingIds', to_jsonb(v_ids),
    'matchingCount', v_matching_count,
    'kindCount', v_kind_count,
    'page', case when v_limit = 0 then 0 else (v_offset / v_limit) end,
    'pageSize', v_limit,
    'localeCounts', v_locale_counts,
    'categoryCounts', v_category_counts,
    'completeness', '[]'::jsonb
  );
end;
$$;

create or replace function public.record_platform_knowledge_admin_action(
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_center jsonb;
  v_article_id uuid;
  v_slug text;
begin
  perform public._kel278_require_platform_admin();
  v_center := public.record_knowledge_evolution_action(p_payload);
  v_article_id := nullif(p_payload->>'article_id', '')::uuid;
  v_slug := nullif(p_payload->>'slug', '');
  if v_article_id is null and v_slug is not null then
    select a.id
    into v_article_id
    from public.knowledge_evolution_articles a
    where a.slug = v_slug
    limit 1;
  end if;
  return jsonb_build_object(
    'ok', true,
    'article_id', v_article_id
  );
end;
$$;

revoke all on function public._kc_admin_article_kind(public.knowledge_evolution_articles) from public, anon, authenticated;
revoke all on function public._kc_admin_article_locale(public.knowledge_evolution_articles) from public, anon, authenticated;
revoke all on function public.list_platform_knowledge_admin_articles(text, jsonb, integer, integer, boolean) from public, anon;
revoke all on function public.record_platform_knowledge_admin_action(jsonb) from public, anon;
grant execute on function public.list_platform_knowledge_admin_articles(text, jsonb, integer, integer, boolean) to authenticated;
grant execute on function public.record_platform_knowledge_admin_action(jsonb) to authenticated;
