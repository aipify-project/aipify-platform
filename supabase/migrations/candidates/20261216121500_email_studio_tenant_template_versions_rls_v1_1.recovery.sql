-- RECOVERY (data-preserving) for Email Studio V1.1 table candidate
-- Does NOT drop the table. Does NOT delete rows.
-- Closes write surface and renames live relation to a retired name for audit retention.
-- Indexes follow the table rename. RPCs must be recovered separately (RPC recovery SQL).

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

  -- Keep RLS forced on retired table; no grants restored.
  execute format(
    'alter table public.%I enable row level security',
    v_retired
  );
  execute format(
    'comment on table public.%I is %L',
    v_retired,
    'Retired Email Studio template versions — data preserved. Not used by runtime. Restore via rename after owner approval.'
  );

  raise notice 'email_studio_template_versions retired to %', v_retired;
end $$;

commit;
