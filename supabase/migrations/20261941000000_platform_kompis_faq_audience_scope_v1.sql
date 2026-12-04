-- Platform Kompis FAQ audience / visibility — additive only
-- STATUS: candidate only until owner YES. Do not apply without AIPIFY_AGENT_5 YES PACK approval.
-- Environment first: Staging auedugihkduoaikfusqe. Production requires separate Production YES.
-- ACL: knowledge_evolution_articles remains revoke-all + platform-admin RPC (is_platform_admin).
-- Existing rows keep audiences = '{}' (fail closed for Kompis retrieval until explicitly tagged).
-- No customer/tenant seeds. No Production writes in this file.

alter table public.knowledge_evolution_articles
  add column if not exists audiences text[] not null default '{}'::text[],
  add column if not exists visibility_purposes text[] not null default '{}'::text[],
  add column if not exists product_refs text[] not null default '{}'::text[],
  add column if not exists panel_refs text[] not null default '{}'::text[],
  add column if not exists program_scope text;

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

create index if not exists knowledge_evolution_articles_audiences_gin
  on public.knowledge_evolution_articles using gin (audiences);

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
    'localizations', v_localizations,
    'created_at', p_article.created_at,
    'updated_at', p_article.updated_at,
    'published_at', p_article.published_at
  );
end;
$$;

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
begin
  perform public._kel278_require_platform_admin();

  v_action := p_payload->>'action';
  v_article_id := (p_payload->>'article_id')::uuid;
  v_id := (p_payload->>'id')::uuid;

  select coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'audiences', '[]'::jsonb))),
    '{}'::text[]
  ) into v_audiences;

  select coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'visibility_purposes', '[]'::jsonb))),
    '{}'::text[]
  ) into v_visibility;

  case v_action
    when 'create_article' then
      v_score := public._kel278_compute_health_score(10, 3, 3, 80, 3);
      insert into public.knowledge_evolution_articles (
        title, slug, source, workflow_status, health_score, health_status, owner, summary,
        audiences, visibility_purposes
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
        coalesce(v_visibility, '{}'::text[])
      )
      returning id into v_article_id;

      insert into public.knowledge_evolution_localizations (article_id, locale, translation_status)
      select v_article_id, loc, 'pending'
      from (values ('en'), ('no'), ('sv'), ('da')) as t(loc);

      perform public._kel278_log_audit(v_article_id, 'article_created', 'Knowledge article created.', p_payload);

    when 'update_article_audiences' then
      update public.knowledge_evolution_articles set
        audiences = coalesce(v_audiences, audiences),
        visibility_purposes = coalesce(v_visibility, visibility_purposes),
        product_refs = coalesce(
          array(select jsonb_array_elements_text(coalesce(p_payload->'product_refs', '[]'::jsonb))),
          product_refs
        ),
        panel_refs = coalesce(
          array(select jsonb_array_elements_text(coalesce(p_payload->'panel_refs', '[]'::jsonb))),
          panel_refs
        ),
        program_scope = coalesce(nullif(p_payload->>'program_scope', ''), program_scope),
        updated_at = now()
      where id = v_article_id;
      perform public._kel278_log_audit(
        v_article_id, 'article_updated',
        'Article audience scope updated.', p_payload
      );

    when 'update_workflow_status' then
      update public.knowledge_evolution_articles set
        workflow_status = coalesce(p_payload->>'workflow_status', workflow_status),
        updated_at = now(),
        published_at = case
          when coalesce(p_payload->>'workflow_status', workflow_status) = 'published' then now()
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
      if not exists (
        select 1
        from public.knowledge_evolution_articles a
        where a.id = v_article_id
          and cardinality(a.audiences) > 0
      ) then
        raise exception 'Cannot publish without audiences';
      end if;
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

grant execute on function public.record_knowledge_evolution_action(jsonb) to authenticated;

comment on column public.knowledge_evolution_articles.audiences is
  'Platform Kompis FAQ audiences. Empty = not eligible for Kompis retrieval (fail closed).';
