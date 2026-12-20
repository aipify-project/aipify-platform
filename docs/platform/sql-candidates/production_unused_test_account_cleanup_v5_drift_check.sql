-- Production cleanup V5: fail-closed live leftover drift check.
-- Does not expand the approved set. Any new leftover session, refresh token,
-- MFA claim, or flow_state row stops apply. Any vanished approved primary key
-- also stops apply, unless that table job is already marked cleaned.
-- The excluded new identity must remain present.
-- Repeat before jobs, before each delete batch, and before finalize.
-- Not applied. Requires owner YES.

do $drift$
declare
  r record;
  v_exists boolean;
  v_cleaned boolean;
  v_jobs_built boolean;
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v5_meta where manifest_frozen) then
    raise exception 'GUARD FAIL: cleanup V5 manifest is not frozen';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  select jobs_built into v_jobs_built from public.aipify_unused_cleanup_v5_meta;

  if not v_jobs_built then
    if not exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') then
      raise exception 'GUARD FAIL: leftover auth identity missing during drift check';
    end if;
  end if;

  if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
     or not exists (select 1 from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86')
     or not exists (select 1 from public.users where id = 'aa609aba-673d-4f2d-89b9-8ce247966019') then
    raise exception 'GUARD FAIL: excluded new identity is missing during drift check';
  end if;

  if exists (
    select 1 from public.aipify_unused_cleanup_v5_ids
    where row_id in (
      '3ed275a4-37e5-4d28-973f-5fe93979326e',
      '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86',
      'aa609aba-673d-4f2d-89b9-8ce247966019'
    )
  ) then
    raise exception 'GUARD FAIL: excluded new identity entered unused ID set';
  end if;

  if (select count(*) from auth.sessions where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0
     or (select count(*) from auth.refresh_tokens where user_id::text = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0 then
    raise exception 'GUARD FAIL: leftover session or refresh token appeared after approval';
  end if;

  if exists (
    select 1
    from auth.mfa_amr_claims c
    join auth.sessions s on s.id = c.session_id
    where s.user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  ) then
    raise exception 'GUARD FAIL: leftover MFA claim appeared after approval';
  end if;

  if exists (
    select 1 from auth.flow_state
    where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
      and id::text not in (
        select row_id from public.aipify_unused_cleanup_v5_expected_ids
        where schema_name = 'auth' and table_name = 'flow_state'
      )
  ) then
    raise exception 'GUARD FAIL: leftover flow_state set changed after approval';
  end if;

  if not v_jobs_built
     or not exists (
       select 1 from public.aipify_unused_cleanup_v5_jobs
       where schema_name = 'auth' and table_name = 'flow_state' and cleaned
     ) then
    if (select count(*) from auth.flow_state where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 5 then
      raise exception 'GUARD FAIL: leftover flow_state count changed after approval';
    end if;
  end if;

  if not v_jobs_built
     or not exists (
       select 1 from public.aipify_unused_cleanup_v5_jobs
       where schema_name = 'public' and table_name = 'kompis_ai_usage_events' and cleaned
     ) then
    if (select count(*) from public.kompis_ai_usage_events where actor_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 5 then
      raise exception 'GUARD FAIL: leftover Kompis usage set changed after approval';
    end if;
  end if;

  for r in
    select * from public.aipify_unused_cleanup_v5_expected_ids
    order by schema_name, table_name, row_id
  loop
    v_cleaned := false;
    if v_jobs_built then
      select coalesce((
        select cleaned from public.aipify_unused_cleanup_v5_jobs
        where schema_name = r.schema_name and table_name = r.table_name
      ), false) into v_cleaned;
    end if;

    execute format(
      'select exists(select 1 from %I.%I where id::text = %L)',
      r.schema_name, r.table_name, r.row_id
    ) into v_exists;

    if not v_cleaned and not v_exists then
      raise exception 'GUARD FAIL: approved leftover primary key vanished: %.% %', r.schema_name, r.table_name, r.row_id;
    end if;

    if v_cleaned and v_exists then
      raise exception 'GUARD FAIL: cleaned leftover primary key reappeared: %.% %', r.schema_name, r.table_name, r.row_id;
    end if;
  end loop;
end;
$drift$;

select
  (select manifest_frozen from public.aipify_unused_cleanup_v5_meta) as manifest_frozen,
  (select auth_locked from public.aipify_unused_cleanup_v5_meta) as auth_locked,
  (select jobs_built from public.aipify_unused_cleanup_v5_meta) as jobs_built,
  (select count(*) from public.aipify_unused_cleanup_v5_expected_ids) as expected_id_count,
  (select count(*) from auth.sessions where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') as leftover_sessions,
  (select count(*) from auth.flow_state where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') as leftover_flow_state;
