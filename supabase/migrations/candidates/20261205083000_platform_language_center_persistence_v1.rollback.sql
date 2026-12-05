-- Rollback / recovery for platform Language Center persistence V1
-- Nondestructive preference: drop RPCs + tables created by the candidate only.
-- Does not touch knowledge_evolution_* / Agent 5 external_id identity.
-- Does not delete TS locale registries.

begin;

drop function if exists public.get_platform_language_center_bundle();
drop function if exists public.publish_platform_translation_version(jsonb);
drop function if exists public.upsert_platform_translation_unit(jsonb);
drop function if exists public.upsert_platform_language_definition(jsonb);
drop function if exists public._plc_log_audit(uuid, text, text, text, integer, jsonb);
drop function if exists public._plc_require_platform_admin();

drop table if exists public.platform_language_center_audit;
drop table if exists public.platform_translation_versions;
drop table if exists public.platform_translation_units;
drop table if exists public.platform_language_markets;
drop table if exists public.platform_language_definitions;

commit;
