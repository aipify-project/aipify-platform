-- LEGACY V1 rollback replaced — DO NOT DROP TABLE.
-- Authoritative data-preserving recovery:
--   supabase/migrations/candidates/20261216121500_email_studio_tenant_template_versions_rls_v1_1.recovery.sql
-- This file now redirects to the same non-destructive retire procedure.

begin;

-- 1) Close privileges (idempotent)
do $$
begin
  if to_regclass('public.email_studio_template_versions') is not null then
    revoke all on table public.email_studio_template_versions from public, anon, authenticated, service_role;
    alter table public.email_studio_template_versions enable row level security;
  end if;
end $$;

-- 2) Retire relation under timestamped name (preserve all rows)
do $$
declare
  v_retired text := 'email_studio_template_versions_retired_' || to_char(timezone('utc', now()), 'YYYYMMDDHH24MISS');
begin
  if to_regclass('public.email_studio_template_versions') is null then
    raise notice 'email_studio_template_versions already absent — nothing to retire';
    return;
  end if;

  execute format(
    'alter table public.email_studio_template_versions rename to %I',
    v_retired
  );

  execute format(
    'alter table public.%I enable row level security',
    v_retired
  );
  execute format(
    'comment on table public.%I is %L',
    v_retired,
    'Retired Email Studio template versions — data preserved. Not used by runtime.'
  );

  raise notice 'email_studio_template_versions retired to %', v_retired;
end $$;

commit;
