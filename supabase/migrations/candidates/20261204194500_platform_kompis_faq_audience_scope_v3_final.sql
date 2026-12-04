-- Platform Kompis FAQ audience / visibility — V3 FINAL SEALED (preflight closure)
-- STATUS: NOT APPLIED. Owner Staging YES required (SQL + bounded negative DB probes).
-- Placement: supabase/migrations/candidates/ — outside ordinary auto-apply queue.
-- Supersedes: 20261204183000_platform_kompis_faq_audience_scope_v3.sql
-- Rejects V1/V2. No Production write testing in this pack.
-- Depends on: 20261465000000_knowledge_evolution_learning_engine_phase278.sql
-- Locale contract (Agent 3 / Language Center): server passes enabled locales from
--   lib/i18n/config.ts LOCALES + lib/i18n/customer-active-locale-registry.ts
--   No competing DB locale registry. No overwrite of language enablement.
-- Preflight locales already present in knowledge_evolution_localizations: en, no, sv, da only.
-- Server retrieval boundary: TS filterKompisKnowledgeForModelInput + resolvePlatformKompisAskAccess.
--   SQL _platform_kompis_filter_knowledge_internal is service_role / owner-only (no client EXECUTE).

-- ---------------------------------------------------------------------------
-- 0. Locale constraint widen (no new registry table)
-- ---------------------------------------------------------------------------
-- Existing rows are en/no/sv/da. Drop hardcoded four-locale check so future
-- registry languages can be inserted by the server without SQL edits.
alter table public.knowledge_evolution_localizations
  drop constraint if exists knowledge_evolution_localizations_locale_check;

alter table public.knowledge_evolution_localizations
  drop constraint if exists knowledge_evolution_localizations_locale_registry_fk;

-- BCP 47-compatible format guard (2–3 letter language, optional script, region, variants).
-- Authoritative enablement stays in TS locale registry — this only blocks malformed tags.
alter table public.knowledge_evolution_localizations
  drop constraint if exists knowledge_evolution_localizations_locale_format_check;

alter table public.knowledge_evolution_localizations
  add constraint knowledge_evolution_localizations_locale_format_check
  check (
    locale ~* '^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$'
  );

-- ---------------------------------------------------------------------------
-- 1. Additive columns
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

-- Existing FAQ classification plan (controlled; no auto-grant; no admin knowledge loss):
-- * workflow_status unchanged (published stays published in Knowledge Evolution Center).
-- * audiences remain '{}' until operators classify via queue.
-- * Live Kompis Core retrieval today uses searchPlatformKnowledge — not these columns —
--   so customer-facing answers are not cut off by this additive schema.
-- * KEC→Kompis retrieval stays fail-closed until classified + persistence flag YES.
update public.knowledge_evolution_articles
set audience_classification_status = case
  when cardinality(audiences) > 0 then 'classified'
  else 'pending_classification'
end
where true;

comment on column public.knowledge_evolution_articles.audiences is
  'Kompis FAQ audiences. Empty = not eligible for KEC Kompis retrieval (fail closed). Never auto-filled for all audiences.';

-- ---------------------------------------------------------------------------
-- 2. Internal helpers — REVOKE from PUBLIC/anon/authenticated (no client CALL)
-- ---------------------------------------------------------------------------
create or replace function public._kel278_jsonb_text_array_or_null(p_payload jsonb, p_key text)
returns text[]
language plpgsql
immutable
set search_path = public
as $$
begin
  if p_payload is null or not (p_payload ? p_key) then
    return null; -- omitted → preserve existing on partial update
  end if;
  return coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->p_key, '[]'::jsonb))),
    '{}'::text[]
  );
end;
$$;

revoke all on function public._kel278_jsonb_text_array_or_null(jsonb, text) from public;
revoke all on function public._kel278_jsonb_text_array_or_null(jsonb, text) from anon, authenticated;

create or replace function public._kel278_require_article_id(p_article_id uuid)
returns uuid
language plpgsql
immutable
set search_path = public
as $$
begin
  if p_article_id is null then
    raise exception 'article_id required';
  end if;
  return p_article_id;
end;
$$;

revoke all on function public._kel278_require_article_id(uuid) from public;
revoke all on function public._kel278_require_article_id(uuid) from anon, authenticated;

create or replace function public._kel278_assert_publishable(p_article_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.knowledge_evolution_articles%rowtype;
begin
  perform public._kel278_require_platform_admin();
  perform public._kel278_require_article_id(p_article_id);

  select * into v_row
  from public.knowledge_evolution_articles
  where id = p_article_id
  for update;

  if not found then
    raise exception 'Article not found';
  end if;

  -- Approved workflow required before publish (published already ok for re-assert).
  if v_row.workflow_status not in ('approved', 'published') then
    raise exception 'Article must be approved before publish';
  end if;

  if cardinality(coalesce(v_row.audiences, '{}'::text[])) = 0 then
    raise exception 'Cannot publish without audiences';
  end if;

  if v_row.audience_classification_status = 'pending_classification' then
    raise exception 'Cannot publish while audience classification is pending';
  end if;

  -- Publish may target FAQ display and/or Kompis retrieval — but purposes must be explicit.
  if not (
    'faq_display' = any(coalesce(v_row.visibility_purposes, '{}'::text[]))
    or 'kompis_retrieval' = any(coalesce(v_row.visibility_purposes, '{}'::text[]))
  ) then
    raise exception 'Cannot publish without faq_display or kompis_retrieval visibility purpose';
  end if;

  -- Merchant-scoped audience may never publish as global (missing program_scope).
  if 'merchant_sales_partner' = any(coalesce(v_row.audiences, '{}'::text[]))
     and v_row.program_scope is null then
    raise exception 'merchant_sales_partner knowledge requires program_scope';
  end if;
end;
$$;

revoke all on function public._kel278_assert_publishable(uuid) from public;
revoke all on function public._kel278_assert_publishable(uuid) from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Internal retrieval filter — NOT callable by clients
--    Callers must be server-side with already-derived scope (never trust body).
-- ---------------------------------------------------------------------------
create or replace function public._platform_kompis_filter_knowledge_internal(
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
  -- Defense in depth: even internal callers cannot pass empty audiences.
  if p_request_audiences is null or cardinality(p_request_audiences) = 0 then
    return jsonb_build_object('items', '[]'::jsonb, 'denied_empty_request_audiences', true);
  end if;

  -- internal_only never granted unless workspace=platform AND allow flag from server scope.
  if p_allow_internal_only and p_workspace is distinct from 'platform' then
    p_allow_internal_only := false;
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
    and a.audience_classification_status = 'classified'
    and cardinality(coalesce(a.audiences, '{}'::text[])) > 0
    and a.audiences && p_request_audiences
    -- faq_display alone does NOT grant Kompis retrieval
    and 'kompis_retrieval' = any(coalesce(a.visibility_purposes, '{}'::text[]))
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
    );

  return jsonb_build_object('items', v_items);
end;
$$;

-- Hard deny client/direct calls (including PUBLIC default grants).
revoke all on function public._platform_kompis_filter_knowledge_internal(text[], text, text, text[], text[], boolean)
  from public;
revoke all on function public._platform_kompis_filter_knowledge_internal(text[], text, text, text[], text[], boolean)
  from anon, authenticated;

-- Authorized server role only (Supabase service_role key — never exposed to browsers).
-- Function owner (postgres) retains EXECUTE. No grant to authenticated/anon.
grant execute on function public._platform_kompis_filter_knowledge_internal(text[], text, text, text[], text[], boolean)
  to service_role;

-- Drop rejected V2 client-callable name if ever applied on a scratch DB.
drop function if exists public.filter_platform_kompis_knowledge_for_retrieval(text[], text, text, text[], text[], boolean);

-- ---------------------------------------------------------------------------
-- 4. Article row builder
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

-- Direct client EXECUTE forbidden. Center/action SECURITY DEFINER RPCs still call this
-- as the function owner (search_path=public) without needing authenticated EXECUTE.
revoke all on function public._kel278_build_article_row(public.knowledge_evolution_articles) from public;
revoke all on function public._kel278_build_article_row(public.knowledge_evolution_articles)
  from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Classification queue (platform admin only)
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
      'empty_audiences_kec_retrieval', 'fail_closed',
      'existing_published_preserved_in_admin', true,
      'live_kompis_core_corpus_unaffected', true,
      'kec_kompis_retrieval_requires_classified_and_kompis_retrieval_purpose', true
    )
  );
end;
$$;

revoke all on function public.list_knowledge_evolution_audience_classification_queue() from public;
revoke all on function public.list_knowledge_evolution_audience_classification_queue() from anon;
grant execute on function public.list_knowledge_evolution_audience_classification_queue() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. record_knowledge_evolution_action — full actions, no publish/scope bypass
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
        v_program_scope,
        case
          when cardinality(coalesce(v_audiences, '{}'::text[])) > 0 then 'classified'
          else 'pending_classification'
        end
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
$$;

revoke all on function public.record_knowledge_evolution_action(jsonb) from public;
revoke all on function public.record_knowledge_evolution_action(jsonb) from anon;
grant execute on function public.record_knowledge_evolution_action(jsonb) to authenticated;

grant execute on function public.get_knowledge_evolution_center(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Server retrieval boundary (authoritative documentation for Staging YES pack)
-- ---------------------------------------------------------------------------
-- Authorized caller roles for _platform_kompis_filter_knowledge_internal:
--   * service_role (GRANT EXECUTE above) via server-only Supabase admin client
--   * postgres / function owner (implicit)
-- Forbidden callers: PUBLIC, anon, authenticated (REVOKE ALL)
--
-- Live Platform Kompis ask path today:
--   POST /api/platform-kompis/ask → resolvePlatformKompisAskAccess (server ACL)
--   → askPlatformKompis → searchPlatformKnowledge (Core corpus)
--   KEC audience columns are NOT read by searchPlatformKnowledge — no bypass of
--   audience filtering for KEC articles because that corpus path is separate and
--   PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED remains false until separate YES.
--
-- When KEC→Kompis persistence is flipped (separate YES):
--   Server must pass scope from resolvePlatformKompisAskAccess only, then either
--   filterKompisKnowledgeForModelInput (TS) and/or service_role RPC
--   _platform_kompis_filter_knowledge_internal — never trust client audiences /
--   workspace / program_scope / product_refs / panel_refs / allow_internal_only.
--
-- Center RPC path for _kel278_build_article_row:
--   authenticated may EXECUTE get_knowledge_evolution_center /
--   list_knowledge_evolution_audience_classification_queue /
--   record_knowledge_evolution_action (SECURITY DEFINER). Those call
--   _kel278_build_article_row as owner — direct authenticated EXECUTE on the
--   helper is revoked.
