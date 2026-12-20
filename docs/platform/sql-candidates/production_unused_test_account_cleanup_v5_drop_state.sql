-- Production cleanup V5: drop V5 state tables and preserved V4 stop-evidence tables
-- only after leftover-priority cleanup verify.
-- Not applied. Requires owner YES.

do $drop_state$
begin
  if exists (select 1 from public.customers where customer_number = 'AIP-000048') then
    raise exception 'GUARD FAIL: leftover cancelled customer still present';
  end if;

  if exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') then
    raise exception 'GUARD FAIL: leftover auth identity still present';
  end if;

  if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
     or not exists (select 1 from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86') then
    raise exception 'GUARD FAIL: excluded new identity missing before state drop';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v5_meta where orphan_rechecked) then
    raise exception 'GUARD FAIL: leftover orphan FK/non-FK recheck is incomplete';
  end if;

  drop table if exists public.aipify_unused_cleanup_v5_jobs;
  drop table if exists public.aipify_unused_cleanup_v5_ref_cols;
  drop table if exists public.aipify_unused_cleanup_v5_scope_cols;
  drop table if exists public.aipify_unused_cleanup_v5_fks;
  drop table if exists public.aipify_unused_cleanup_v5_expected_ids;
  drop table if exists public.aipify_unused_cleanup_v5_ids;
  drop table if exists public.aipify_unused_cleanup_v5_auth;
  drop table if exists public.aipify_unused_cleanup_v5_users;
  drop table if exists public.aipify_unused_cleanup_v5_companies;
  drop table if exists public.aipify_unused_cleanup_v5_targets;
  drop table if exists public.aipify_unused_cleanup_v5_meta;

  drop table if exists public.aipify_unused_cleanup_v4_jobs;
  drop table if exists public.aipify_unused_cleanup_v4_ref_cols;
  drop table if exists public.aipify_unused_cleanup_v4_scope_cols;
  drop table if exists public.aipify_unused_cleanup_v4_fks;
  drop table if exists public.aipify_unused_cleanup_v4_ids;
  drop table if exists public.aipify_unused_cleanup_v4_auth;
  drop table if exists public.aipify_unused_cleanup_v4_users;
  drop table if exists public.aipify_unused_cleanup_v4_companies;
  drop table if exists public.aipify_unused_cleanup_v4_targets;
  drop table if exists public.aipify_unused_cleanup_v4_meta;
end;
$drop_state$;
