-- PREPARED_ONLY — apply AFTER website_kompis_appearance_per_site_v1.sql PASS.
-- AIPIFY — Per-site appearance grants V1
--
-- PURPOSE
--   RLS on per-install tables; EXECUTE authenticated write RPCs; EXECUTE public get to anon+authenticated.
--   Does NOT grant table SELECT. Does NOT flip APP writer/publish. Does NOT mutate public-chain files.
--
-- DEPENDS ON
--   website_kompis_appearance_per_site_v1.sql (exact SHA at apply time)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES → YES_DESIGN_PACK_APPEARANCE_PER_SITE_SQL
-- ROLLBACK
--   revoke execute on public.publish_website_kompis_appearance_settings_for_install(uuid, text) from authenticated;
--   revoke execute on public.upsert_website_kompis_appearance_settings_for_install(uuid, text, text, boolean, text) from authenticated;
--   revoke execute on public.get_website_kompis_appearance_settings_for_install(uuid) from authenticated;
--   revoke execute on public.get_public_website_kompis_appearance_published(uuid) from anon, authenticated;

begin;

alter table public.website_kompis_appearance_settings_by_install enable row level security;
alter table public.website_kompis_appearance_published_by_install enable row level security;
revoke all on table public.website_kompis_appearance_settings_by_install from public, anon, authenticated;
revoke all on table public.website_kompis_appearance_published_by_install from public, anon, authenticated;

grant execute on function public.get_website_kompis_appearance_settings_for_install(uuid) to authenticated;
grant execute on function public.upsert_website_kompis_appearance_settings_for_install(uuid, text, text, boolean, text) to authenticated;
grant execute on function public.publish_website_kompis_appearance_settings_for_install(uuid, text) to authenticated;
grant execute on function public.get_public_website_kompis_appearance_published(uuid) to anon, authenticated;

commit;
