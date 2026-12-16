-- AIPIFY GLOBAL LANGUAGE CENTER V1 — Y1 read-only verification
-- SQL_APPLY=NO side effects. Safe to run before/after durable persistence apply.
-- Does not create, alter, or drop objects. Does not touch Website Kompis public chain.

-- Preflight (expect null before apply; non-null after authorized apply):
select
  to_regclass('public.platform_language_definitions') as platform_language_definitions,
  to_regclass('public.platform_language_markets') as platform_language_markets,
  to_regclass('public.platform_translation_units') as platform_translation_units,
  to_regclass('public.platform_translation_versions') as platform_translation_versions,
  to_regclass('public.platform_language_center_audit') as platform_language_center_audit,
  to_regclass('public.aipify_locale_registry') as competing_locale_registry_must_be_null;

-- Postflight RPC presence (null until apply):
select
  to_regprocedure('public.get_platform_language_center_bundle()') as get_bundle,
  to_regprocedure('public.upsert_platform_language_definition(jsonb)') as upsert_language,
  to_regprocedure('public.upsert_platform_translation_unit(jsonb)') as upsert_unit,
  to_regprocedure('public.publish_platform_translation_version(jsonb)') as publish_version;

-- Privilege sanity (after apply): tables must not be granted to anon/authenticated for direct DML.
select
  c.relname,
  has_table_privilege('anon', c.oid, 'select') as anon_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'platform_language_definitions',
    'platform_language_markets',
    'platform_translation_units',
    'platform_translation_versions',
    'platform_language_center_audit'
  )
order by c.relname;
