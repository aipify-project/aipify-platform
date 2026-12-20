-- Production cleanup V5: leftover-only Auth lock.
-- Bans only the leftover auth identity. Does not delete sessions, refresh
-- tokens, or MFA claims. Any leftover session/refresh/MFA dependency stops and
-- rolls back this lock. Does not pause Auth globally and does not change the
-- excluded new identity. This is a protected Auth write and requires owner YES.
-- Not applied. Requires owner YES.

do $lock$
declare
  v_banned timestamptz;
  v_sessions int;
  v_refresh int;
  v_mfa int;
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null
     or not exists (select 1 from public.aipify_unused_cleanup_v5_meta where manifest_frozen) then
    raise exception 'GUARD FAIL: cleanup V5 manifest is not frozen';
  end if;

  if exists (select 1 from public.aipify_unused_cleanup_v5_meta where auth_locked) then
    raise exception 'GUARD FAIL: leftover Auth lock already applied';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  select banned_until into v_banned
  from auth.users
  where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
  for update;

  if not found then
    raise exception 'GUARD FAIL: leftover auth identity missing before Auth lock';
  end if;

  select count(*) into v_sessions
  from auth.sessions
  where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae';

  select count(*) into v_refresh
  from auth.refresh_tokens
  where user_id::text = 'f010df47-705d-4fd8-84b7-8e4d91f33dae';

  select count(*) into v_mfa
  from auth.mfa_amr_claims c
  join auth.sessions s on s.id = c.session_id
  where s.user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae';

  if v_sessions <> 0 or v_refresh <> 0 or v_mfa <> 0 then
    raise exception 'GUARD FAIL: leftover session, refresh token, or MFA claim is outside the frozen manifest';
  end if;

  update public.aipify_unused_cleanup_v5_meta
  set leftover_banned_until_was_null = (v_banned is null),
      leftover_banned_until_snapshot = v_banned;

  update auth.users
  set banned_until = timestamptz '9999-12-31 23:59:59+00'
  where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae';

  if (select count(*) from auth.sessions where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0
     or (select count(*) from auth.refresh_tokens where user_id::text = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') <> 0
     or exists (
       select 1
       from auth.mfa_amr_claims c
       join auth.sessions s on s.id = c.session_id
       where s.user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae'
     ) then
    raise exception 'GUARD FAIL: leftover session, refresh token, or MFA claim appeared during Auth lock';
  end if;

  if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e') then
    raise exception 'GUARD FAIL: excluded new identity missing after leftover Auth lock';
  end if;

  if (select banned_until from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
       is not distinct from timestamptz '9999-12-31 23:59:59+00' then
    raise exception 'GUARD FAIL: excluded new identity was banned';
  end if;

  update public.aipify_unused_cleanup_v5_meta set auth_locked = true;
end;
$lock$;

select
  (select auth_locked from public.aipify_unused_cleanup_v5_meta) as auth_locked,
  (select banned_until from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') as leftover_banned_until,
  (select count(*) from auth.sessions where user_id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') as leftover_sessions,
  (select count(*) from auth.refresh_tokens where user_id::text = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') as leftover_refresh_tokens,
  (select count(*) from auth.sessions where user_id = '3ed275a4-37e5-4d28-973f-5fe93979326e') as new_identity_sessions;
