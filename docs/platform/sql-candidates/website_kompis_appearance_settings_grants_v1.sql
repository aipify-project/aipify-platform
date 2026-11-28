-- PREPARED_ONLY — do not apply until AFTER website_kompis_appearance_settings_v1.sql
-- and AFTER a separate Staging activation YES (grants + APP writer gate).
-- AIPIFY — Website Kompis appearance settings grants V1
--
-- PURPOSE
--   Enable RLS + grant EXECUTE on appearance RPCs to authenticated.
--   APP writer gate (WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE) stays false until this YES.
--
-- DEPENDS ON
--   docs/platform/sql-candidates/website_kompis_appearance_settings_v1.sql
--   SHA256 6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696
--
-- NON-EFFECTS
--   Does NOT flip APP writer gate
--   Does NOT mutate public-chain widget files
--   Does NOT enable provision / Stripe / media upload
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES
-- ROLLBACK
--   revoke execute on function public.get_website_kompis_appearance_settings() from authenticated;
--   revoke execute on function public.upsert_website_kompis_appearance_settings(text, text, boolean, text) from authenticated;

begin;

alter table public.website_kompis_appearance_settings enable row level security;

-- No direct table policies for authenticated — access only via security definer RPCs.
revoke all on table public.website_kompis_appearance_settings from public, anon, authenticated;

grant execute on function public.get_website_kompis_appearance_settings() to authenticated;
grant execute on function public.upsert_website_kompis_appearance_settings(text, text, boolean, text) to authenticated;

commit;
