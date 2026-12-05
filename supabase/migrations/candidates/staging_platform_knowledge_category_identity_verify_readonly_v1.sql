-- Staging RO preflight / postflight — platform knowledge category identity V1
-- Environment expectation: auedugihkduoaikfusqe
-- Read-only. No writes.

select jsonb_build_object(
  'project_expectation', 'auedugihkduoaikfusqe',
  'has_platform_knowledge_categories', to_regclass('public.platform_knowledge_categories') is not null,
  'has_import_rpc', to_regprocedure('public.import_platform_knowledge_draft(jsonb)') is not null,
  'has_list_categories_rpc', to_regprocedure('public.list_platform_knowledge_categories(boolean)') is not null,
  'ke_columns', (
    select jsonb_build_object(
      'external_id', exists (
        select 1 from information_schema.columns
        where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='external_id'
      ),
      'category_key', exists (
        select 1 from information_schema.columns
        where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='category_key'
      ),
      'subcategory_key', exists (
        select 1 from information_schema.columns
        where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='subcategory_key'
      ),
      'locale', exists (
        select 1 from information_schema.columns
        where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='locale'
      ),
      'ownership_scope', exists (
        select 1 from information_schema.columns
        where table_schema='public' and table_name='knowledge_evolution_articles' and column_name='ownership_scope'
      )
    )
  ),
  'categories', case
    when to_regclass('public.platform_knowledge_categories') is null then null
    else (
      select jsonb_build_object(
        'total', count(*)::int,
        'roots', count(*) filter (where parent_key is null and archived_at is null)::int,
        'subs', count(*) filter (where parent_key is not null and archived_at is null)::int
      )
      from public.platform_knowledge_categories
    )
  end,
  'ke_identity', case
    when to_regclass('public.knowledge_evolution_articles') is null then null
    else (
      select jsonb_build_object(
        'total', count(*)::int,
        'with_external_id', count(*) filter (where external_id is not null)::int,
        'drafts', count(*) filter (where workflow_status='draft')::int,
        'ownership_internal', count(*) filter (where coalesce(ownership_scope,'')='aipify_internal')::int,
        'accept_rows', count(*) filter (where external_id like 'accept-%')::int
      )
      from public.knowledge_evolution_articles
    )
  end,
  'faq_preservation', case
    when to_regclass('public.tenant_public_companion_faq_items') is null then jsonb_build_object('table_absent', true)
    else (
      select jsonb_build_object(
        'total', count(*)::int,
        'note', 'Staging may differ from Production 6451; never mutate customer FAQ in this pack'
      )
      from public.tenant_public_companion_faq_items
    )
  end,
  'duplicate_index_present', exists (
    select 1 from pg_indexes
    where schemaname='public'
      and indexname='knowledge_evolution_articles_external_locale_uidx'
  )
) as verify;
