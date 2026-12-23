-- Restore leftover Auth lock if V5 apply stops before leftover auth deletion.
-- Auth lock does not delete leftover sessions or refresh tokens.
-- Does not change the excluded new identity.
-- Not applied. Requires owner YES if a stopped apply left the leftover ban in place.

do $unlock$
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null then
    raise exception 'GUARD FAIL: cleanup V5 state is missing';
  end if;

  if not exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae') then
    raise exception 'GUARD FAIL: leftover auth identity already deleted; ban restore is not applicable';
  end if;

  update auth.users
  set banned_until = case
    when (select leftover_banned_until_was_null from public.aipify_unused_cleanup_v5_meta) then null
    else (select leftover_banned_until_snapshot from public.aipify_unused_cleanup_v5_meta)
  end
  where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae';

  update public.aipify_unused_cleanup_v5_meta set auth_locked = false;
end;
$unlock$;
