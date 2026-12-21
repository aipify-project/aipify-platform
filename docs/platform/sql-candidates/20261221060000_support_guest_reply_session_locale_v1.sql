-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_V7_APPROVED_SELLER_COMPLETE_PRODUCTION_FUNCTIONAL_CLOSURE
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production only after Staging PASS
-- Purpose: Guest reply session returns the recipient locale stored with the token,
--          or the ticket owner's preferred locale when that column exists.
-- Does NOT: send mail, create tokens, seed tickets, activate languages, or auto-link accounts.
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

alter table public.platform_support_guest_reply_tokens
  add column if not exists locale text null;

alter table public.platform_support_guest_reply_tokens
  drop constraint if exists platform_support_guest_reply_tokens_locale_chk;

alter table public.platform_support_guest_reply_tokens
  add constraint platform_support_guest_reply_tokens_locale_chk
  check (
    locale is null
    or (
      char_length(locale) between 2 and 16
      and locale ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})?$'
    )
  );

drop function if exists public.persist_platform_support_guest_reply_token(text, uuid, text, timestamptz, uuid);

create or replace function public.persist_platform_support_guest_reply_token(
  p_token_hash text,
  p_ticket_id uuid,
  p_recipient_email text,
  p_expires_at timestamptz,
  p_message_id uuid default null,
  p_locale text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_recipient_email, '')));
  v_locale text := nullif(lower(btrim(coalesce(p_locale, ''))), '');
  v_id uuid;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token_hash');
  end if;
  if p_ticket_id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_ticket');
  end if;
  if v_email = '' or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_recipient');
  end if;
  if p_expires_at is null or p_expires_at <= timezone('utc', now()) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_expiry');
  end if;
  if v_locale is not null and (
    char_length(v_locale) < 2
    or char_length(v_locale) > 16
    or v_locale !~ '^[a-z]{2,3}(-[a-z0-9]{2,8})?$'
  ) then
    v_locale := null;
  end if;

  insert into public.platform_support_guest_reply_tokens (
    token_hash,
    ticket_id,
    recipient_email_normalized,
    message_id,
    expires_at,
    locale
  )
  values (
    p_token_hash,
    p_ticket_id,
    v_email,
    p_message_id,
    p_expires_at,
    v_locale
  )
  on conflict (token_hash) do update
    set expires_at = excluded.expires_at,
        message_id = coalesce(excluded.message_id, platform_support_guest_reply_tokens.message_id),
        locale = coalesce(excluded.locale, platform_support_guest_reply_tokens.locale)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.persist_platform_support_guest_reply_token(text, uuid, text, timestamptz, uuid, text)
  from public, anon, authenticated;
grant execute on function public.persist_platform_support_guest_reply_token(text, uuid, text, timestamptz, uuid, text)
  to service_role;

create or replace function public.get_platform_support_guest_reply_session(
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_row public.platform_support_guest_reply_tokens%rowtype;
  v_ticket_number text;
  v_locale text;
  v_created_by uuid;
begin
  if p_token is null or char_length(p_token) < 40 or char_length(p_token) > 64 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;

  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');

  select * into v_row
  from public.platform_support_guest_reply_tokens
  where token_hash = v_hash
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_row.revoked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;
  if v_row.expires_at <= timezone('utc', now()) then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;

  begin
    v_ticket_number := public._pscwv1_ticket_number(v_row.ticket_id);
  exception when others then
    v_ticket_number := 'SUP-' || upper(substr(replace(v_row.ticket_id::text, '-', ''), 1, 8));
  end;

  v_locale := nullif(lower(btrim(coalesce(v_row.locale, ''))), '');

  if v_locale is null
     and exists (
       select 1
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'users'
         and column_name = 'preferred_locale'
     )
  then
    select t.created_by into v_created_by
    from public.app_portal_support_requests t
    where t.id = v_row.ticket_id
    limit 1;

    if v_created_by is not null then
      execute
        'select nullif(lower(btrim(coalesce(u.preferred_locale, ''''))), '''')
           from public.users u
          where u.auth_user_id = $1
          limit 1'
        into v_locale
        using v_created_by;
    end if;
  end if;

  if v_locale is not null and (
    char_length(v_locale) < 2
    or char_length(v_locale) > 16
    or v_locale !~ '^[a-z]{2,3}(-[a-z0-9]{2,8})?$'
  ) then
    v_locale := null;
  end if;

  return jsonb_build_object(
    'ok', true,
    'ticket_number', v_ticket_number,
    'expires_at', v_row.expires_at,
    'locale', v_locale
  );
end;
$$;

revoke all on function public.get_platform_support_guest_reply_session(text)
  from public;
grant execute on function public.get_platform_support_guest_reply_session(text)
  to anon, authenticated, service_role;
