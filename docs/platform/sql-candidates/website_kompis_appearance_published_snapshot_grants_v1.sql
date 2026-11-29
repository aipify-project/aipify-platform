-- PREPARED_ONLY — apply AFTER website_kompis_appearance_published_snapshot_v1.sql PASS.
-- AIPIFY — Published appearance snapshot grants V1
--
-- PURPOSE
--   RLS on published table; EXECUTE publish to authenticated; EXECUTE public get to anon+authenticated.
--   Does NOT grant table SELECT. Does NOT flip APP writer. Does NOT mutate public-chain files.
--
-- DEPENDS ON
--   website_kompis_appearance_published_snapshot_v1.sql (exact SHA at apply time)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES
-- ROLLBACK
--   revoke execute on public.publish_website_kompis_appearance_settings(text) from authenticated;
--   revoke execute on public.get_public_website_kompis_appearance_published(uuid) from anon, authenticated;

begin;

alter table public.website_kompis_appearance_published enable row level security;
revoke all on table public.website_kompis_appearance_published from public, anon, authenticated;

grant execute on function public.publish_website_kompis_appearance_settings(text) to authenticated;
grant execute on function public.get_public_website_kompis_appearance_published(uuid) to anon, authenticated;

commit;
