-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_V6_OWNER_QA_PENDING_SELLER_APP_PRODUCT_STORE_SUPPORT_KNOWLEDGE_GLC_FINAL
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production only after Staging PASS
-- Purpose: Repair list_app_portal_published_knowledge so the published/chosen/filtered
--          CTEs remain in scope for total, page items, and categories.
-- Root cause: the YES-applied V1 list function used WITH only for the count statement.
--             Later statements raised: relation "filtered" does not exist.
-- Does NOT: seed FAQ, publish owner content, expose marketing-public or platform_admin
--           articles, call paid translation, or widen RLS on knowledge_evolution_articles.
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

create or replace function public._app_kc_audience_allowed(p_audiences text[])
returns boolean
language sql
immutable
as $$
  select coalesce(p_audiences, '{}'::text[]) @> array['app_customer']::text[]
    and not (coalesce(p_audiences, '{}'::text[]) && array['public_aipify', 'platform_admin', 'platform_support']::text[]);
$$;

create or replace function public._app_kc_article_eligible(
  p_audiences text[],
  p_classification text,
  p_visibility text[],
  p_program_scope text
)
returns boolean
language sql
immutable
as $$
  select public._app_kc_audience_allowed(p_audiences)
    and coalesce(p_classification, '') = 'classified'
    and coalesce(p_visibility, '{}'::text[]) @> array['faq_display']::text[]
    and not (coalesce(p_visibility, '{}'::text[]) @> array['internal_only']::text[])
    and nullif(trim(coalesce(p_program_scope, '')), '') is null;
$$;

create or replace function public._app_kc_require_authenticated_account()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'knowledge_permission_denied';
  end if;
  if not exists (
    select 1 from public.users u where u.auth_user_id = auth.uid()
  ) then
    raise exception 'knowledge_permission_denied';
  end if;
end;
$$;

create or replace function public.list_app_portal_published_knowledge(
  p_locale text default 'en',
  p_category text default null,
  p_search text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_locale text := lower(coalesce(nullif(trim(p_locale), ''), 'en'));
  v_category text := nullif(trim(p_category), '');
  v_search text := lower(trim(coalesce(p_search, '')));
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_total integer := 0;
  v_items jsonb := '[]'::jsonb;
  v_categories jsonb := '[]'::jsonb;
begin
  perform public._app_kc_require_authenticated_account();

  with published as (
    select a.*
    from public.knowledge_evolution_articles a
    where a.workflow_status = 'published'
      and public._app_kc_article_eligible(
        a.audiences,
        a.audience_classification_status,
        a.visibility_purposes,
        a.program_scope
      )
  ),
  chosen as (
    select distinct on (coalesce(nullif(p.external_id, ''), p.id::text))
      p.id,
      p.title,
      p.slug,
      p.summary,
      p.locale,
      p.category_key,
      p.subcategory_key,
      p.external_id,
      p.published_at,
      p.updated_at,
      (lower(coalesce(p.locale, '')) = v_locale) as locale_match
    from published p
    order by
      coalesce(nullif(p.external_id, ''), p.id::text),
      (lower(coalesce(p.locale, '')) = v_locale) desc,
      (lower(coalesce(p.locale, '')) = 'no') desc,
      p.updated_at desc
  ),
  filtered as (
    select *
    from chosen
    where (v_category is null or category_key = v_category)
      and (
        v_search = ''
        or lower(title) like '%' || v_search || '%'
        or lower(summary) like '%' || v_search || '%'
        or lower(coalesce(category_key, '')) like '%' || v_search || '%'
      )
  ),
  page as (
    select *
    from filtered
    order by published_at desc nulls last, updated_at desc
    limit v_limit offset v_offset
  )
  select
    (select count(*)::integer from filtered),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id,
        'title', f.title,
        'slug', f.slug,
        'summary', f.summary,
        'locale', f.locale,
        'category_key', f.category_key,
        'subcategory_key', f.subcategory_key,
        'external_id', f.external_id,
        'published_at', f.published_at,
        'updated_at', f.updated_at,
        'translation_missing', not f.locale_match,
        'original_locale', f.locale
      ) order by f.published_at desc nulls last, f.updated_at desc)
      from page f
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'key', c.category_key,
        'count', c.n
      ) order by c.category_key)
      from (
        select category_key, count(*)::integer as n
        from chosen
        where coalesce(category_key, '') <> ''
        group by category_key
      ) c
    ), '[]'::jsonb)
  into v_total, v_items, v_categories;

  return jsonb_build_object(
    'found', true,
    'locale', v_locale,
    'total', v_total,
    'limit', v_limit,
    'offset', v_offset,
    'categories', v_categories,
    'items', v_items
  );
end;
$$;

create or replace function public.get_app_portal_published_knowledge_article(
  p_article_ref text,
  p_locale text default 'en'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_locale text := lower(coalesce(nullif(trim(p_locale), ''), 'en'));
  v_ref text := trim(coalesce(p_article_ref, ''));
  v_src public.knowledge_evolution_articles;
  v_art public.knowledge_evolution_articles;
begin
  perform public._app_kc_require_authenticated_account();

  if v_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into v_src
    from public.knowledge_evolution_articles
    where id = v_ref::uuid
      and workflow_status = 'published'
      and public._app_kc_article_eligible(
        audiences,
        audience_classification_status,
        visibility_purposes,
        program_scope
      );
  else
    select * into v_src
    from public.knowledge_evolution_articles
    where slug = v_ref
      and workflow_status = 'published'
      and public._app_kc_article_eligible(
        audiences,
        audience_classification_status,
        visibility_purposes,
        program_scope
      )
    order by
      (lower(coalesce(locale, '')) = v_locale) desc,
      (lower(coalesce(locale, '')) = 'no') desc,
      updated_at desc
    limit 1;
  end if;

  if v_src.id is null then
    return jsonb_build_object('found', false);
  end if;

  select * into v_art
  from public.knowledge_evolution_articles a
  where a.workflow_status = 'published'
    and public._app_kc_article_eligible(
      a.audiences,
      a.audience_classification_status,
      a.visibility_purposes,
      a.program_scope
    )
    and coalesce(nullif(a.external_id, ''), a.id::text)
      = coalesce(nullif(v_src.external_id, ''), v_src.id::text)
  order by
    (lower(coalesce(a.locale, '')) = v_locale) desc,
    (lower(coalesce(a.locale, '')) = 'no') desc,
    a.updated_at desc
  limit 1;

  if v_art.id is null then
    v_art := v_src;
  end if;

  return jsonb_build_object(
    'found', true,
    'id', v_art.id,
    'title', v_art.title,
    'slug', v_art.slug,
    'summary', v_art.summary,
    'locale', v_art.locale,
    'category_key', v_art.category_key,
    'subcategory_key', v_art.subcategory_key,
    'external_id', v_art.external_id,
    'published_at', v_art.published_at,
    'updated_at', v_art.updated_at,
    'translation_missing', lower(coalesce(v_art.locale, '')) <> v_locale,
    'original_locale', v_art.locale
  );
end;
$$;

revoke all on function public._app_kc_audience_allowed(text[]) from public, anon, authenticated;
revoke all on function public._app_kc_article_eligible(text[], text, text[], text) from public, anon, authenticated;
revoke all on function public._app_kc_require_authenticated_account() from public, anon, authenticated;
revoke all on function public.list_app_portal_published_knowledge(text, text, text, integer, integer) from public, anon;
revoke all on function public.get_app_portal_published_knowledge_article(text, text) from public, anon;
grant execute on function public.list_app_portal_published_knowledge(text, text, text, integer, integer) to authenticated;
grant execute on function public.get_app_portal_published_knowledge_article(text, text) to authenticated;
