-- PREPARED_ONLY — do not apply until exact owner YES (separate from draft settings).
-- AIPIFY — Website Kompis published appearance snapshot V1
--
-- PURPOSE
--   Separate published snapshot from APP draft settings so visitor widgets never
--   read unpublished drafts. Public read returns allowlisted presentation fields only.
--
-- EFFECTS (when applied)
--   + public.website_kompis_appearance_published
--   + public.publish_website_kompis_appearance_settings(text)
--   + public.get_public_website_kompis_appearance_published(uuid)  -- install/org bound
--   revoke all from public/anon/authenticated (grants deferred)
--
-- NON-EFFECTS
--   Does NOT grant anon EXECUTE until separate grants YES
--   Does NOT mutate Website Kompis public-chain embed/widget files
--   Does NOT flip APP writer gate
--
-- DEPENDS ON
--   website_kompis_appearance_settings_v1 (draft table + upsert)
--   get_app_organization_context()
--   install/site binding helper used by public widget resolve (exact helper TBD at apply)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES
-- ROLLBACK
--   DROP FUNCTION public.get_public_website_kompis_appearance_published(uuid);
--   DROP FUNCTION public.publish_website_kompis_appearance_settings(text);
--   DROP TABLE public.website_kompis_appearance_published;

begin;

create table if not exists public.website_kompis_appearance_published (
  organization_id uuid primary key,
  accent_token text not null
    check (accent_token in ('companion_purple', 'soft_indigo', 'slate')),
  welcome_message text
    check (welcome_message is null or char_length(welcome_message) <= 160),
  show_branding boolean not null default true,
  published_at timestamptz not null default now(),
  published_by uuid null,
  schema_version text not null default 'public_appearance_v1'
);

revoke all on table public.website_kompis_appearance_published from public, anon, authenticated;

-- Body intentionally incomplete until apply YES: must wire exact public install/site
-- resolver used by the frozen public chain (no client-supplied organization_id).
-- publish_website_kompis_appearance_settings copies draft → published for auth org.
-- get_public_website_kompis_appearance_published resolves org from install binding only.

commit;
