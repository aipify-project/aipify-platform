-- Local disposable assertions for appearance settings candidate (no apply).
-- Run only against a disposable local Postgres with the candidate loaded.

do $$
begin
  assert to_regclass('public.website_kompis_appearance_settings') is not null;
  assert exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'get_website_kompis_appearance_settings'
  );
  assert exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'upsert_website_kompis_appearance_settings'
  );
  raise notice 'website_kompis_appearance_settings_v1 local assertions ok';
end $$;
