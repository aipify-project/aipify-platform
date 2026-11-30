-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_THEME_CORE_V1_SQL
--   (Production twin: YES_PRODUCTION_DESIGN_PACK_THEME_CORE_V1_SQL — same bytes)
-- Environment: Staging first · Production only after Staging green
-- Depends on: website_kompis_appearance_per_site_v1 (+ grants) already applied
-- Forbidden: auth.users · Stripe · public chain bind · data rewrite of real customers
--
-- PURPOSE
--   Persist theme_id as SoR (not accent-only collapse). Additive columns only.
--   Legacy accent_token retained for bridge; theme_id backfilled deterministically.
--   theme_tokens jsonb stores allowlisted Core contract projection (no arbitrary CSS).
--
-- SUPERSEDES for Production readiness:
--   Prior Production YES for appearance_per_site alone is insufficient for Design Pack value.
--   Apply appearance_per_site (if missing) THEN this theme_core_v1 THEN site entitlement writer.
--
-- NON-EFFECTS
--   Does not flip PUBLISH_LIVE · does not bind public chain · does not grant design_pack
--
-- ROLLBACK
--   ALTER TABLE … DROP COLUMN theme_id, theme_tokens (draft + published)
--   Restore upsert/get RPC bodies from appearance_per_site_v1 if replaced below

begin;

-- Draft
alter table public.website_kompis_appearance_settings_by_install
  add column if not exists theme_id text;

alter table public.website_kompis_appearance_settings_by_install
  add column if not exists theme_tokens jsonb not null default '{}'::jsonb;

-- Published
alter table public.website_kompis_appearance_published_by_install
  add column if not exists theme_id text;

alter table public.website_kompis_appearance_published_by_install
  add column if not exists theme_tokens jsonb not null default '{}'::jsonb;

-- Allowlist theme_id (matches lib/kompis-design-pack/theme-core-contract-v1.ts)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'website_kompis_appearance_by_install_theme_id_chk'
  ) then
    alter table public.website_kompis_appearance_settings_by_install
      add constraint website_kompis_appearance_by_install_theme_id_chk
      check (
        theme_id is null or theme_id in (
          'aipify_classic','nordic_light','ocean_blue',
          'midnight_glass','executive','emerald','warm_sunset',
          'christmas','winter_frost','celebration'
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'website_kompis_appearance_published_theme_id_chk'
  ) then
    alter table public.website_kompis_appearance_published_by_install
      add constraint website_kompis_appearance_published_theme_id_chk
      check (
        theme_id is null or theme_id in (
          'aipify_classic','nordic_light','ocean_blue',
          'midnight_glass','executive','emerald','warm_sunset',
          'christmas','winter_frost','celebration'
        )
      );
  end if;
end $$;

-- Deterministic legacy backfill (no destructive rewrite of accent_token)
update public.website_kompis_appearance_settings_by_install
set theme_id = case accent_token
  when 'slate' then 'nordic_light'
  when 'soft_indigo' then 'ocean_blue'
  else 'aipify_classic'
end
where theme_id is null;

update public.website_kompis_appearance_published_by_install
set theme_id = case accent_token
  when 'slate' then 'nordic_light'
  when 'soft_indigo' then 'ocean_blue'
  else 'aipify_classic'
end
where theme_id is null;

-- NOTE: upsert/get/publish RPC bodies that accept p_theme_id and return theme_id
-- must be shipped in companion candidate
--   website_kompis_appearance_theme_core_v1_rpcs.sql
-- or extended in a follow-up YES. This file is schema + backfill only.

commit;
