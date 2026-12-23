-- Production cleanup V4: drop temporary state tables after leftover-priority cleanup.
-- Not applied. Requires owner YES.

do $drop_state$
begin
  if exists (select 1 from public.customers where customer_number = 'AIP-000048') then
    raise exception 'GUARD FAIL: leftover cancelled customer still present';
  end if;

  if exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') then
    raise exception 'GUARD FAIL: leftover auth identity still present';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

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
