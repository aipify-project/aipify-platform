-- Protected SQL YES — no writes.
-- Missing reader functions return false flags instead of raising.
with fn as (
  select
    p.proname,
    pg_get_function_identity_arguments(p.oid) as args,
    pg_get_functiondef(p.oid) as def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'list_app_portal_published_knowledge',
      'get_app_portal_published_knowledge_article',
      '_app_kc_audience_allowed',
      '_app_kc_article_eligible'
    )
)
select jsonb_build_object(
  'list_reader_present',
    exists (select 1 from fn where proname = 'list_app_portal_published_knowledge'),
  'get_reader_present',
    exists (select 1 from fn where proname = 'get_app_portal_published_knowledge_article'),
  'audience_requires_app_customer',
    coalesce((select position('app_customer' in def) > 0 from fn where proname = '_app_kc_audience_allowed' limit 1), false),
  'audience_excludes_public_aipify',
    coalesce((select position('public_aipify' in def) > 0 from fn where proname = '_app_kc_audience_allowed' limit 1), false),
  'audience_excludes_platform',
    coalesce((select position('platform_admin' in def) > 0 from fn where proname = '_app_kc_audience_allowed' limit 1), false),
  'eligibility_requires_faq_display',
    coalesce((select position('faq_display' in def) > 0 from fn where proname = '_app_kc_article_eligible' limit 1), false),
  'no_paid_license_gate',
    coalesce((select position('_apsf260_require_app_access' in def) = 0 from fn where proname = 'list_app_portal_published_knowledge' limit 1), false),
  'published_only',
    coalesce((select position('published' in def) > 0 from fn where proname = 'list_app_portal_published_knowledge' limit 1), false),
  'list_reader_keeps_cte_scope',
    coalesce((
      select
        position('into v_total, v_items, v_categories' in def) > 0
        and position('select count(*)::integer into v_total from filtered' in def) = 0
      from fn
      where proname = 'list_app_portal_published_knowledge'
      limit 1
    ), false)
) as verify_app_knowledge_reader_cte_repair;
