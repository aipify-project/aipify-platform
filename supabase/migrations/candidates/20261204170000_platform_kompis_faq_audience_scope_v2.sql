-- Platform Kompis FAQ audience / visibility — V2 candidate (SECURITY CLOSURE)
-- STATUS: NOT APPLIED. Owner YES required. Staging first (auedugihkduoaikfusqe).
-- Placement: supabase/migrations/candidates/ — NOT in the ordinary apply queue.
-- Replaces rejected V1 candidate 20261941000000 (collided with certified_sales_partner_core_v1).
-- Depends on: 20261465000000_knowledge_evolution_learning_engine_phase278.sql (applied).
-- No customer seeds. No Production writes. No Website Kompis frozen-chain changes.

-- ---------------------------------------------------------------------------
-- 0. Authoritative global locale registry (future languages = insert row)
-- ---------------------------------------------------------------------------
create table if not exists public.aipify_locale_registry (
  locale_code text primary key,
  enabled boolean not null default true,
  is_core boolean not null default false,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

revoke all on public.aipify_locale_registry from public, anon, authenticated;
grant select on public.aipify_locale_registry to authenticated;

insert into public.aipify_locale_registry (locale_code, enabled, is_core, sort_order) values
  ('en', true, true, 10),
  ('no', true, true, 20),
  ('sv', true, true, 30),
  ('da', true, true, 40),
  ('pl', true, true, 50),
  ('uk', true, true, 60),
  ('es', true, false, 70)
on conflict (locale_code) do update
set enabled = excluded.enabled,
    is_core = excluded.is_core,
    sort_order = excluded.sort_order;

create or replace function public.aipify_enabled_locale_codes()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(locale_code order by sort_order, locale_code), '{}'::text[])
  from public.aipify_locale_registry
  where enabled = true;
$$;

revoke all on function public.aipify_enabled_locale_codes() from public, anon;
grant execute on function public.aipify_enabled_locale_codes() to authenticated;

-- Widen localization check: any enabled registry locale (no hardcoded en/no/sv/da list).
alter table public.knowledge_evolution_localizations
  drop constraint if exists knowledge_evolution_localizations_locale_check;

alter table public.knowledge_evolution_localizations
  add constraint knowledge_evolution_localizations_locale_registry_fk
  foreign key (locale) references public.aipify_locale_registry (locale_code);

-- ---------------------------------------------------------------------------
-- 1. Additive audience / visibility columns
-- ---------------------------------------------------------------------------
alter table public.knowledge_evolution_articles
  add column if not exists audiences text[] not null default '{}'::text[],
  add column if not exists visibility_purposes text[] not null default '{}'::text[],
  add column if not exists product_refs text[] not null default '{}'::text[],
  add column if not exists panel_refs text[] not null default '{}'::text[],
  add column if not exists program_scope text,
  add column if not exists audience_classification_status text not null default 'pending_classification';

alter table public.knowledge_evolution_articles
  drop constraint if exists knowledge_evolution_articles_audiences_check;

alter table public.knowledge_evolution_articles
  add constraint knowledge_evolution_articles_audiences_check check (
    audiences <@ array[
      'public_aipify',
      'platform_admin',
      'app_customer',
      'growth_partner',
      'merchant_sales_partner',
      'platform_support'
    ]::text[]
  );

alter table public.knowledge_evolution_articles
  drop constraint if exists knowledge_evolution_articles_visibility_purposes_check;

alter table public.knowledge_evolution_articles
  add constraint knowledge_evolution_articles_visibility_purposes_check check (
    visibility_purposes <@ array[
      'faq_display',
      'kompis_retrieval',
      'internal_only'
    ]::text[]
  );

alter table public.knowledge_evolution_articles
  drop constraint if exists knowledge_evolution_articles_audience_classification_status_check;

alter table public.knowledge_evolution_articles
  add constraint knowledge_evolution_articles_audience_classification_status_check check (
    audience_classification_status in ('pending_classification', 'classified', 'not_applicable')
  );

create index if not exists knowledge_evolution_articles_audiences_gin
  on public.knowledge_evolution_articles using gin (audiences);

create index if not exists knowledge_evolution_articles_audience_class_idx
  on public.knowledge_evolution_articles (audience_classification_status, workflow_status);

-- Existing knowledge classification plan (no auto-grant, no knowledge loss):
-- * Existing rows keep workflow_status (published stays published in admin).
-- * audiences default '{}' → fail-closed for Kompis retrieval.
-- * audience_classification_status = pending_classification until operators tag audiences.
-- * Operators use list_knowledge_evolution_audience_classification_queue + update_article_audiences.
update public.knowledge_evolution_articles
set audience_classification_status = case
  when cardinality(audiences) > 0 then 'classified'
  else 'pending_classification'
end
where true;

comment on column public.knowledge_evolution_articles.audiences is
  'Kompis FAQ audiences. Empty = not eligible for retrieval (fail closed). Never auto-filled for all audiences.';

-- ---------------------------------------------------------------------------
-- 2. Helpers — publish gate + optional jsonb array parse (omit vs empty)
-- ---------------------------------------------------------------------------
create or replace function public._kel278_jsonb_text_array_or_null(p_payload jsonb, p_key text)
returns text[]
language plpgsql
immutable
set search_path = public
as $$
begin
  -- Missing key → NULL (preserve existing column on partial update).
  -- Present key (including []) → parsed array (explicit empty allowed for drafts).
  if p_payload is null or not (p_payload ? p_key) then
    return null;
  end if;
  return coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->p_key, '[]'::jsonb))),
    '{}'::text[]
  );
end;
$$;

create or replace function public._kel278_assert_publishable(p_article_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.knowledge_evolution_articles%rowtype;
begin
  select * into v_row
  from public.knowledge_evolution_articles
  where id = p_article_id
  for update;

  if not found then
    raise exception 'Article not found';
  end if;

  if cardinality(coalesce(v_row.audiences, '{}'::text[])) = 0 then
    raise exception 'Cannot publish without audiences';
  end if;

  if not ('kompis_retrieval' = any(coalesce(v_row.visibility_purposes, '{}'::text[])))
     and not ('faq_display' = any(coalesce(v_row.visibility_purposes, '{}'::text[]))) then
    raise exception 'Cannot publish without visibility_purposes including kompis_retrieval or faq_display';
  end if;

  if v_row.audience_classification_status = 'pending_classification' then
    raise exception 'Cannot publish while audience classification is pending';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Article row builder (includes new columns)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 4. Classification queue (existing FAQ — operator tagging, no auto-grant)
-- ---------------------------------------------------------------------------
create or replace function public.list_knowledge_evolution_audience_classification_queue()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._kel278_require_platform_admin();

  return jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(public._kel278_build_article_row(a) order by a.updated_at desc)
      from public.knowledge_evolution_articles a
      where a.audience_classification_status = 'pending_classification'
        and a.workflow_status in ('draft', 'review_required', 'approved', 'published')
        and cardinality(coalesce(a.audiences, '{}'::text[])) = 0
    ), '[]'::jsonb),
    'policy', jsonb_build_object(
      'auto_grant_all_audiences', false,
      'empty_audiences_retrieval', 'fail_closed',
      'existing_published_preserved', true,
      'kompis_retrieval_requires_classified_audiences', true
    )
  );
end;
$$;

revoke all on function public.list_knowledge_evolution_audience_classification_queue() from public, anon;
grant execute on function public.list_knowledge_evolution_audience_classification_queue() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Retrieval filter RPC — metadata is not access control
-- ---------------------------------------------------------------------------
create or replace function public.filter_platform_kompis_knowledge_for_retrieval(
  p_request_audiences text[],
  p_workspace text,
  p_program_scope text default null,
  p_allowed_product_refs text[] default '{}'::text[],
  p_allowed_panel_refs text[] default '{}'::text[],
  p_allow_internal_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_items jsonb := '[]'::jsonb;
begin
  -- Callers: authenticated platform/app/partner ask routes only; still fail closed on empty audiences.
  if p_request_audiences is null or cardinality(p_request_audiences) = 0 then
    return jsonb_build_object('items', '[]'::jsonb, 'denied_empty_request_audiences', true);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id,
    'title', a.title,
    'summary', a.summary,
    'audiences', to_jsonb(a.audiences),
    'visibility_purposes', to_jsonb(a.visibility_purposes),
    'product_refs', to_jsonb(a.product_refs),
    'panel_refs', to_jsonb(a.panel_refs),
    'program_scope', a.program_scope
  ) order by a.updated_at desc), '[]'::jsonb)
  into v_items
  from public.knowledge_evolution_articles a
  where a.workflow_status = 'published'
    and cardinality(coalesce(a.audiences, '{}'::text[])) > 0
    and a.audiences && p_request_audiences
    and (
      'kompis_retrieval' = any(coalesce(a.visibility_purposes, '{}'::text[]))
      or 'faq_display' = any(coalesce(a.visibility_purposes, '{}'::text[]))
    )
    and (
      not ('internal_only' = any(coalesce(a.visibility_purposes, '{}'::text[])))
      or (p_allow_internal_only and p_workspace = 'platform')
    )
    and (
      a.program_scope is null
      or (p_program_scope is not null and a.program_scope = p_program_scope)
    )
    and (
      cardinality(coalesce(a.product_refs, '{}'::text[])) = 0
      or a.product_refs && coalesce(p_allowed_product_refs, '{}'::text[])
    )
    and (
      cardinality(coalesce(a.panel_refs, '{}'::text[])) = 0
      or a.panel_refs && coalesce(p_allowed_panel_refs, '{}'::text[])
    )
    and a.audience_classification_status = 'classified';

  return jsonb_build_object('items', v_items);
end;
$$;

revoke all on function public.filter_platform_kompis_knowledge_for_retrieval(text[], text, text, text[], text[], boolean)
  from public, anon;
grant execute on function public.filter_platform_kompis_knowledge_for_retrieval(text[], text, text, text[], text[], boolean)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 6. record_knowledge_evolution_action — full action set, no publish bypass
-- ---------------------------------------------------------------------------
create or replace function public.record_knowledge_evolution_action(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
  v_article_id uuid;
  v_id uuid;
  v_score integer;
  v_audiences text[];
  v_visibility text[];
  v_product_refs text[];
  v_panel_refs text[];
  v_program_scope text;
  v_next_status text;
begin
  perform public._kel278_require_platform_admin();

  v_action := p_payload->>'action';
  v_article_id := (p_payload->>'article_id')::uuid;
  v_id := (p_payload->>'id')::uuid;

  v_audiences := public._kel278_jsonb_text_array_or_null(p_payload, 'audiences');
  v_visibility := public._kel278_jsonb_text_array_or_null(p_payload, 'visibility_purposes');
  v_product_refs := public._kel278_jsonb_text_array_or_null(p_payload, 'product_refs');
  v_panel_refs := public._kel278_jsonb_text_array_or_null(p_payload, 'panel_refs');

  if p_payload ? 'program_scope' then
    v_program_scope := nullif(p_payload->>'program_scope', '');
  else
    v_program_scope := null; -- signal omit; handled per-branch
  end if;

  case v_action
    when 'create_article' then
      v_score := public._kel278_compute_health_score(10, 3, 3, 80, 3);
      insert into public.knowledge_evolution_articles (
        title, slug, source, workflow_status, health_score, health_status, owner, summary,
        audiences, visibility_purposes, product_refs, panel_refs, program_scope,
        audience_classification_status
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
        case when p_payload ? 'program_scope' then v_program_scope else null end,
        case
          when cardinality(coalesce(v_audiences, '{}'::text[])) > 0 then 'classified'
          else 'pending_classification'
        end
      )
      returning id into v_article_id;

      -- Dynamic locales from authoritative registry — no hardcoded language list.
      insert into public.knowledge_evolution_localizations (article_id, locale, translation_status)
      select v_article_id, r.locale_code, 'pending'
      from public.aipify_locale_registry r
      where r.enabled = true
      order by r.sort_order, r.locale_code;

      perform public._kel278_log_audit(v_article_id, 'article_created', 'Knowledge article created.', p_payload);

    when 'update_article_audiences' then
      update public.knowledge_evolution_articles set
        audiences = case when v_audiences is null then audiences else v_audiences end,
        visibility_purposes = case when v_visibility is null then visibility_purposes else v_visibility end,
        product_refs = case when v_product_refs is null then product_refs else v_product_refs end,
        panel_refs = case when v_panel_refs is null then panel_refs else v_panel_refs end,
        program_scope = case
          when p_payload ? 'program_scope' then v_program_scope
          else program_scope
        end,
        audience_classification_status = case
          when v_audiences is null then audience_classification_status
          when cardinality(v_audiences) > 0 then 'classified'
          else 'pending_classification'
        end,
        updated_at = now()
      where id = v_article_id;

      -- Published articles may not keep empty audiences after a partial update that clears them.
      if exists (
        select 1 from public.knowledge_evolution_articles a
        where a.id = v_article_id
          and a.workflow_status = 'published'
          and cardinality(coalesce(a.audiences, '{}'::text[])) = 0
      ) then
        raise exception 'Published articles cannot have empty audiences';
      end if;

      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        'Article audience scope updated.', p_payload
      );

    when 'update_workflow_status' then
      v_next_status := coalesce(p_payload->>'workflow_status', null);
      if v_next_status = 'published' then
        perform public._kel278_assert_publishable(v_article_id);
      end if;

      update public.knowledge_evolution_articles set
        workflow_status = coalesce(v_next_status, workflow_status),
        updated_at = now(),
        published_at = case
          when coalesce(v_next_status, workflow_status) = 'published' then now()
          else published_at
        end
      where id = v_article_id;
      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        coalesce(p_payload->>'summary', 'Article workflow status updated.'), p_payload
      );

    when 'approve_article' then
      update public.knowledge_evolution_articles set
        workflow_status = 'approved',
        updated_at = now()
      where id = v_article_id;
      perform public._kel278_log_audit(
        v_article_id, 'approval_completed',
        coalesce(p_payload->>'summary', format('Article approved by %s.', coalesce(p_payload->>'approval_role', 'knowledge_admin'))),
        p_payload
      );

    when 'publish_article' then
      perform public._kel278_assert_publishable(v_article_id);
      update public.knowledge_evolution_articles set
        workflow_status = 'published',
        published_at = now(),
        updated_at = now()
      where id = v_article_id;
      perform public._kel278_log_audit(
        v_article_id, 'publication_completed',
        coalesce(p_payload->>'summary', 'Article published.'), p_payload
      );

    when 'archive_article' then
      update public.knowledge_evolution_articles set
        workflow_status = 'archived',
        updated_at = now()
      where id = v_article_id;
      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        'Article archived.', p_payload
      );

    when 'accept_recommendation' then
      update public.knowledge_evolution_recommendations set status = 'accepted' where id = v_id;
      perform public._kel278_log_audit(
        v_article_id, 'recommendation_accepted',
        coalesce(p_payload->>'summary', 'Knowledge recommendation accepted.'), p_payload
      );

    when 'decline_recommendation' then
      update public.knowledge_evolution_recommendations set status = 'declined' where id = v_id;
      perform public._kel278_log_audit(
        v_article_id, 'recommendation_declined',
        coalesce(p_payload->>'summary', 'Knowledge recommendation declined.'), p_payload
      );

    when 'resolve_gap' then
      update public.knowledge_evolution_gaps set resolved = true where id = v_id;
      perform public._kel278_log_audit(
        null, 'gap_resolved',
        coalesce(p_payload->>'summary', 'Knowledge gap marked resolved.'), p_payload
      );

    when 'accept_suggestion' then
      update public.knowledge_evolution_suggestions set status = 'accepted' where id = v_id;
      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        'Knowledge improvement suggestion accepted.', p_payload
      );

    else
      raise exception 'Invalid action';
  end case;

  return public.get_knowledge_evolution_center(coalesce(p_payload->'filters', '{}'::jsonb));
end;
$$;

revoke all on function public.record_knowledge_evolution_action(jsonb) from public, anon;
grant execute on function public.record_knowledge_evolution_action(jsonb) to authenticated;

-- Keep get_knowledge_evolution_center executable (unchanged signature).
grant execute on function public.get_knowledge_evolution_center(jsonb) to authenticated;
